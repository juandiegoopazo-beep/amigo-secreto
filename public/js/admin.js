import { supabase } from "./supabaseClient.js";

const listaEl = document.getElementById("lista-participantes");
const inputNombre = document.getElementById("nombre-participante");
const btnAgregar = document.getElementById("btn-agregar");
const btnSortear = document.getElementById("btn-sortear");
const errorCrear = document.getElementById("error-crear");

let participantes = []; // { nombre }

function render() {
  listaEl.innerHTML = "";
  participantes.forEach((p, i) => {
    const li = document.createElement("li");
    li.className = "fila-participante";
    li.innerHTML = `
      <div class="avatar-mini" style="display:flex;align-items:center;justify-content:center;font-size:16px;">🙂</div>
      <span class="nombre">${escapeHtml(p.nombre)}</span>
      <button class="quitar" data-i="${i}" title="Quitar">✕</button>
    `;
    listaEl.appendChild(li);
  });
  btnSortear.disabled = participantes.length < 3;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function agregar() {
  const nombre = inputNombre.value.trim();
  if (!nombre) return;
  if (participantes.some((p) => p.nombre.toLowerCase() === nombre.toLowerCase())) {
    inputNombre.value = "";
    return;
  }
  participantes.push({ nombre });
  inputNombre.value = "";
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
function sortear(nombres) {
  const indices = nombres.map((_, i) => i);
  let intentos = 0;
  while (intentos < 200) {
    const barajado = [...indices].sort(() => Math.random() - 0.5);
    const valido = barajado.every((destino, origen) => destino !== origen);
    if (valido) return barajado;
    intentos++;
  }
  // fallback: rotación simple (siempre válida si hay 2+ personas)
  return indices.map((_, i) => (i + 1) % indices.length);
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

    const orden = sortear(creados);
    const actualizaciones = creados.map((p, i) =>
      supabase.from("participants").update({ assigned_to: creados[orden[i]].id }).eq("id", p.id)
    );
    const resultados = await Promise.all(actualizaciones);
    const falla = resultados.find((r) => r.error);
    if (falla) throw falla.error;

    const url = `${location.origin}${location.pathname.replace(/index\.html$/, "")}evento.html?e=${evento.id}`;
    document.getElementById("input-enlace").value = url;
    document.getElementById("link-ir-evento").href = url;

    document.getElementById("vista-crear").classList.add("oculto");
    document.getElementById("vista-link").classList.remove("oculto");
  } catch (err) {
    console.error(err);
    errorCrear.textContent = "Ocurrió un error creando el sorteo: " + (err.message || err);
    errorCrear.classList.remove("oculto");
    btnSortear.disabled = false;
    btnSortear.textContent = "Sortear y crear enlace 🎲";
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
