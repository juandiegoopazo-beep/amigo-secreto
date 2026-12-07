import { supabase } from "./supabaseClient.js";

const params = new URLSearchParams(location.search);
const eventId = params.get("e");
const personalId = params.get("p"); // presente cuando es un link personal

const elCargando = document.getElementById("cargando");
const vistaConfirmar = document.getElementById("vista-confirmar");
const vistaQuienSoy = document.getElementById("vista-quien-soy");
const vistaWishlist = document.getElementById("vista-mi-wishlist");
const vistaRevelar = document.getElementById("vista-revelar");
const selectorPersonas = document.getElementById("selector-personas");
const tituloEvento = document.getElementById("titulo-evento");
const subEvento = document.getElementById("sub-evento");

let evento = null;
let participantes = [];
let yo = null; // participante seleccionado/confirmado

function claveStorage() {
  return `amigo-secreto:${eventId}:yo`;
}

function avatarDe(p) {
  return p.photo_url || `https://api.dicebear.com/7.x/thumbs/svg?seed=${encodeURIComponent(p.name)}`;
}

function mostrar(vista) {
  [vistaConfirmar, vistaQuienSoy, vistaWishlist, vistaRevelar].forEach((v) => v.classList.add("oculto"));
  vista.classList.remove("oculto");
}

async function cargarEvento() {
  if (!eventId) {
    elCargando.textContent = "Falta el enlace del evento. Pide el link completo a quien organizó el sorteo.";
    return;
  }

  const { data: ev, error: errEv } = await supabase.from("events").select("*").eq("id", eventId).single();
  if (errEv || !ev) {
    elCargando.textContent = "No encontramos este evento. Revisa que el enlace esté completo.";
    return;
  }
  evento = ev;
  tituloEvento.textContent = ev.name || "Amigo Secreto";

  const { data: parts, error: errParts } = await supabase
    .from("participants")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });
  if (errParts) {
    elCargando.textContent = "Ocurrió un error cargando a los participantes.";
    return;
  }
  participantes = parts || [];
  elCargando.classList.add("oculto");

  // Link personal: ya sabemos quién es, solo falta confirmar.
  if (personalId) {
    const persona = participantes.find((p) => p.id === personalId);
    if (persona) {
      const yaConfirmado = localStorage.getItem(claveStorage()) === persona.id;
      if (yaConfirmado) {
        yo = persona;
        despuesDeElegir();
      } else {
        mostrarConfirmacion(persona);
      }
      return;
    }
    // Si el id no existe (link roto), cae al flujo genérico de abajo.
  }

  const idGuardado = localStorage.getItem(claveStorage());
  const recordado = participantes.find((p) => p.id === idGuardado);
  if (recordado) {
    yo = recordado;
    despuesDeElegir();
  } else {
    renderSelectorPersonas();
    mostrar(vistaQuienSoy);
  }
}

function mostrarConfirmacion(persona) {
  document.getElementById("confirmar-foto").src = avatarDe(persona);
  document.getElementById("confirmar-nombre").textContent = persona.name;
  mostrar(vistaConfirmar);

  document.getElementById("btn-confirmar-si").onclick = () => elegirPersona(persona);
  document.getElementById("btn-confirmar-no").onclick = () => {
    renderSelectorPersonas();
    mostrar(vistaQuienSoy);
  };
}

function renderSelectorPersonas() {
  selectorPersonas.innerHTML = "";
  participantes.forEach((p) => {
    const div = document.createElement("div");
    div.className = "avatar-opcion";
    div.dataset.id = p.id;
    div.innerHTML = `
      <img src="${avatarDe(p)}">
      <div>${escapeHtml(p.name)}</div>
    `;
    div.addEventListener("click", () => elegirPersona(p));
    selectorPersonas.appendChild(div);
  });
}

function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function elegirPersona(p) {
  yo = p;
  localStorage.setItem(claveStorage(), p.id);
  despuesDeElegir();
}

function despuesDeElegir() {
  subEvento.textContent = `Hola, ${yo.name}`;
  const necesitaWishlist = !yo.wishlist || yo.wishlist.trim() === "";
  if (necesitaWishlist) {
    document.getElementById("mi-nombre").textContent = yo.name;
    mostrar(vistaWishlist);
  } else {
    prepararRevelar();
  }
}

// --- Paso wishlist ---
let archivoFoto = null;
document.getElementById("input-foto").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  archivoFoto = file;
  const preview = document.getElementById("preview-foto");
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("oculto");
  document.getElementById("texto-foto").textContent = file.name;
});

document.getElementById("btn-guardar-wishlist").addEventListener("click", async () => {
  const btn = document.getElementById("btn-guardar-wishlist");
  const errorEl = document.getElementById("error-wishlist");
  errorEl.classList.add("oculto");
  btn.disabled = true;
  btn.textContent = "Guardando...";

  try {
    const wishlist = document.getElementById("input-wishlist").value.trim();
    let photoUrl = yo.photo_url || null;

    if (archivoFoto) {
      const ext = archivoFoto.name.split(".").pop();
      const ruta = `${eventId}/${yo.id}.${ext}`;
      const { error: errSubida } = await supabase.storage.from("fotos").upload(ruta, archivoFoto, { upsert: true });
      if (errSubida) throw errSubida;
      const { data: pub } = supabase.storage.from("fotos").getPublicUrl(ruta);
      photoUrl = pub.publicUrl + `?v=${Date.now()}`;
    }

    const { data: actualizado, error: errUpd } = await supabase
      .from("participants")
      .update({ wishlist, photo_url: photoUrl })
      .eq("id", yo.id)
      .select()
      .single();
    if (errUpd) throw errUpd;

    yo = actualizado;
    prepararRevelar();
  } catch (err) {
    console.error(err);
    errorEl.textContent = "No pudimos guardar: " + (err.message || err);
    errorEl.classList.remove("oculto");
  } finally {
    btn.disabled = false;
    btn.textContent = "Guardar y continuar 🎁";
  }
});

// --- Paso revelar ---
async function prepararRevelar() {
  mostrar(vistaRevelar);
  const cajaAntes = document.getElementById("caja-antes-revelar");
  const cajaResultado = document.getElementById("caja-resultado");

  if (yo.revealed) {
    await mostrarResultado();
    cajaAntes.classList.add("oculto");
    cajaResultado.classList.remove("oculto");
    return;
  }

  cajaAntes.classList.remove("oculto");
  cajaResultado.classList.add("oculto");

  const boton = document.getElementById("boton-regalo");
  boton.replaceWith(boton.cloneNode(true)); // limpia listeners de una vista anterior
  const botonNuevo = document.getElementById("boton-regalo");
  botonNuevo.addEventListener("click", async function manejador() {
    botonNuevo.removeEventListener("click", manejador);
    botonNuevo.classList.add("abriendo");
    lanzarConfeti();

    setTimeout(async () => {
      await supabase.from("participants").update({ revealed: true }).eq("id", yo.id);
      await mostrarResultado();
      cajaAntes.classList.add("oculto");
      cajaResultado.classList.remove("oculto");
    }, 650);
  });
}

async function mostrarResultado() {
  const { data: asignado, error } = await supabase
    .from("participants")
    .select("*")
    .eq("id", yo.assigned_to)
    .single();
  if (error || !asignado) return;

  document.getElementById("nombre-asignado").textContent = asignado.name;
  document.getElementById("foto-asignado").src = avatarDe(asignado);

  if (evento?.budget) {
    const chip = document.getElementById("chip-presupuesto");
    chip.textContent = `Presupuesto: ${evento.budget}`;
    chip.classList.remove("oculto");
  }

  const cajaWishlist = document.getElementById("caja-wishlist-asignado");
  if (asignado.wishlist && asignado.wishlist.trim() !== "") {
    document.getElementById("texto-wishlist-asignado").textContent = asignado.wishlist;
    cajaWishlist.classList.remove("oculto");
  }
}

function lanzarConfeti() {
  const contenedor = document.getElementById("confeti");
  const colores = ["#c0392b", "#1e5631", "#e8b73a", "#fdf6ec", "#2e8b4f"];
  for (let i = 0; i < 90; i++) {
    const pedazo = document.createElement("div");
    pedazo.className = "pedazo";
    pedazo.style.left = Math.random() * 100 + "vw";
    pedazo.style.background = colores[Math.floor(Math.random() * colores.length)];
    pedazo.style.animationDuration = 2 + Math.random() * 1.8 + "s";
    pedazo.style.transform = `rotate(${Math.random() * 360}deg)`;
    contenedor.appendChild(pedazo);
    setTimeout(() => pedazo.remove(), 4200);
  }
}

cargarEvento();
