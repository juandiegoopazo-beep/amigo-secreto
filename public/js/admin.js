import { supabase } from "./supabaseClient.js";

const listaEl = document.getElementById("lista-participantes");
const inputNombre = document.getElementById("nombre-participante");
const inputFoto = document.getElementById("foto-participante");
const previewPendiente = document.getElementById("preview-pendiente");
const previewPendienteImg = document.getElementById("preview-pendiente-img");
const btnAgregar = document.getElementById("btn-agregar");
const btnSortear = document.getElementById("btn-sortear");
const errorCrear = document.getElementById("error-crear");

let participantes = []; // { nombre, archivo, previewUrl }
let archivoPendiente = null;
let previewPendienteUrl = null;

inputFoto.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  archivoPendiente = file;
  previewPendienteUrl = URL.createObjectURL(file);
  previewPendienteImg.src = previewPendienteUrl;
  previewPendiente.classList.remove("oculto");
});

function render() {
  listaEl.innerHTML = "";
  participantes.forEach((p, i) => {
    const li = document.createElement("li");
    li.className = "fila-participante";
    const avatar = p.previewUrl
      ? `<img src="${p.previewUrl}" class="avatar-mini">`
      : `<div class="avatar-mini" style="display:flex;align-items:center;justify-content:center;font-size:16px;">🙂</div>`;
    li.innerHTML = `
      ${avatar}
      <span class="nombre">${escapeHtml(p.nombre)}</span>
      <button class="quitar" data-i="${i}" title="Quitar">✕</button>
    `;
    listaEl.appendChild(li);
  });
  btnSortear.disabled = participantes.length < 3;
}

function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function agregar() {
  const nombre = inputNombre.value.trim();
  if (!nombre) return;
  if (participantes.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) {
    inputNombre.value = "";
    return;
  }
  participantes.push({ nombre, archivo: archivoPendiente, previewUrl: previewPendienteUrl });
  inputNombre.value = "";
  inputFoto.value = "";
  archivoPendiente = null;
  previewPendienteUrl = null;
  previewPendiente.classList.add("oculto");
  inputNombre.focus();
  render();
}

btnAgregar.addEventListener("click", agregar);
inputNombre.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    agregar();
  }
});

listaEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button.quitar");
  if (!btn) return;
  const i = parseInt(btn.dataset.i, 10);
  participantes.splice(i, 1);
  render();
});

// Genera una asignación tipo "derangement": nadie se saca a sí mismo.
function sortear(n) {
  const indices = Array.from({ length: n }, (_, i) => i);
  let intentos = 0;
  while (intentos < 200) {
    const barajado = [...indices].sort(() => Math.random() - 0.5);
    const valido = barajado.every((destino, origen) => destino !== origen);
    if (valido) return barajado;
    intentos++;
  }
  return indices.map((_, i) => (i + 1) % indices.length); // fallback: rotación
}

function rutaBase() {
  return `${location.origin}${location.pathname.replace(/index\.html$/, "")}evento.html`;
}

function renderLinks(evento, personas) {
  const listaLinks = document.getElementById("lista-links");
  listaLinks.innerHTML = "";
  personas.forEach((p) => {
    const url = `${rutaBase()}?e=${evento.id}&p=${p.id}`;
    const li = document.createElement("li");
    li.className = "fila-participante";
    const avatar = p.photo_url
      ? `<img src="${p.photo_url}" class="avatar-mini">`
      : `<div class="avatar-mini" style="display:flex;align-items:center;justify-content:center;font-size:16px;">🙂</div>`;
    li.innerHTML = `
      ${avatar}
      <span class="nombre">${escapeHtml(p.name)}</span>
      <button class="boton-secundario copiar-link" data-url="${url}" style="width:auto; margin:0; padding:8px 12px; font-size:13px;">Copiar link</button>
    `;
    listaLinks.appendChild(li);
  });

  const linkGenerico = `${rutaBase()}?e=${evento.id}`;
  document.getElementById("input-enlace").value = linkGenerico;

  listaLinks.addEventListener("click", (e) => {
    const btn = e.target.closest("button.copiar-link");
    if (!btn) return;
    navigator.clipboard?.writeText(btn.dataset.url);
    const original = btn.textContent;
    btn.textContent = "¡Copiado!";
    setTimeout(() => (btn.textContent = original), 1500);
  });
}

btnSortear.addEventListener("click", async () => {
  errorCrear.classList.add("oculto");
  if (participantes.length < 3) return;

  btnSortear.disabled = true;
  btnSortear.textContent = "Creando...";

  try {
    const nombreEvento = document.getElementById("nombre-evento").value.trim() || "Amigo Secreto";
    const presupuesto = document.getElementById("presupuesto").value.trim();

    const { data: evento, error: errEvento } = await supabase
      .from("events")
      .insert({ name: nombreEvento, budget: presupuesto || null, drawn: true })
      .select()
      .single();
    if (errEvento) throw errEvento;

    const filas = participantes.map((p) => ({ event_id: evento.id, name: p.nombre }));
    const { data: creados, error: errParticipantes } = await supabase
      .from("participants")
      .insert(filas)
      .select();
    if (errParticipantes) throw errParticipantes;

    // Subir fotos que el admin haya adjuntado, en el mismo orden en que se insertaron.
    for (let i = 0; i < creados.length; i++) {
      const archivo = participantes[i]?.archivo;
      if (!archivo) continue;
      const ext = archivo.name.split(".").pop() || "jpg";
      const ruta = `${evento.id}/${creados[i].id}.${ext}`;
      const { error: errSubida } = await supabase.storage.from("fotos").upload(ruta, archivo, { upsert: true });
      if (errSubida) {
        console.warn("No se pudo subir la foto de", participantes[i].nombre, errSubida);
        continue;
      }
      const { data: pub } = supabase.storage.from("fotos").getPublicUrl(ruta);
      creados[i].photo_url = pub.publicUrl + `?v=${Date.now()}`;
      await supabase.from("participants").update({ photo_url: creados[i].photo_url }).eq("id", creados[i].id);
    }

    const orden = sortear(creados.length);
    const actualizaciones = creados.map((p, i) =>
      supabase.from("participants").update({ assigned_to: creados[orden[i]].id }).eq("id", p.id)
    );
    const resultados = await Promise.all(actualizaciones);
    const falla = resultados.find((r) => r.error);
    if (falla) throw falla.error;

    renderLinks(evento, creados);

    document.getElementById("vista-crear").classList.add("oculto");
    document.getElementById("vista-link").classList.remove("oculto");
  } catch (err) {
    console.error(err);
    errorCrear.textContent = "Ocurrió un error creando el sorteo: " + (err.message || err);
    errorCrear.classList.remove("oculto");
    btnSortear.disabled = false;
    btnSortear.textContent = "Sortear y generar links 🎲";
  }
});

document.getElementById("btn-copiar").addEventListener("click", () => {
  const input = document.getElementById("input-enlace");
  input.select();
  navigator.clipboard?.writeText(input.value);
  const btn = document.getElementById("btn-copiar");
  const original = btn.textContent;
  btn.textContent = "¡Copiado!";
  setTimeout(() => (btn.textContent = original), 1500);
});

render();
