// Animación de nieve cayendo en el fondo
const contenedor = document.getElementById("nieve");
const copos = ["❄", "❅", "❆"];
const cantidad = 28;

for (let i = 0; i < cantidad; i++) {
  const copo = document.createElement("span");
  copo.className = "copo";
  copo.textContent = copos[Math.floor(Math.random() * copos.length)];
  copo.style.left = Math.random() * 100 + "vw";
  const tam = 10 + Math.random() * 18;
  copo.style.fontSize = tam + "px";
  const duracion = 8 + Math.random() * 10;
  copo.style.animationDuration = duracion + "s";
  copo.style.animationDelay = -(Math.random() * duracion) + "s";
  contenedor.appendChild(copo);
}
