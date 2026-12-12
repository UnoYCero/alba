// Nombre para la revisión local. Hasta confirmar el registro, el HTML base dice Alba Labs.
const marcaModular = "Quarks";
document.querySelectorAll("[data-marca]").forEach(elemento => {
  elemento.textContent = marcaModular;
});
const puerta = document.querySelector(".opciones [data-marca]").closest("a");
const mensaje = puerta.querySelector("small");
mensaje.textContent = mensaje.textContent.replace("Alba Labs", marcaModular);
const enlace = new URL(puerta.href);
enlace.searchParams.set("text", mensaje.textContent);
puerta.href = enlace.href;

document.querySelector("[data-year]").textContent = new Date().getFullYear();
const menu = document.querySelector(".menu");
const boton = menu.querySelector("button");
const movil = matchMedia("(max-width: 760px)");
menu.classList.add("interactivo");

function abrir(abierto) {
  boton.setAttribute("aria-expanded", String(abierto));
  boton.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
  menu.classList.toggle("abierto", abierto);
}
boton.addEventListener("click", () => {
  const mostrar = !menu.classList.contains("abierto");
  abrir(mostrar);
  if (mostrar) menu.querySelector("nav a").focus();
});
menu.addEventListener("click", evento => {
  if (evento.target.closest("a")) abrir(false);
});
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape" && menu.classList.contains("abierto")) {
    abrir(false);
    boton.focus();
  }
});
document.addEventListener("click", evento => {
  if (!menu.contains(evento.target)) abrir(false);
});
menu.addEventListener("focusout", evento => {
  if (!menu.contains(evento.relatedTarget)) abrir(false);
});
movil.addEventListener("change", () => abrir(false));

const reducir = matchMedia("(prefers-reduced-motion: reduce)");
const espacio = matchMedia("(min-height: 700px)");
let viaje;
async function iniciar() {
  if (reducir.matches || !espacio.matches || navigator.connection?.saveData || location.protocol === "file:") {
    viaje?.pausar();
    return;
  }
  try {
    const { montar } = await import("./portada-viaje.js");
    viaje ??= montar();
    if (!reducir.matches && espacio.matches) viaje.activar();
  } catch (error) {
    console.warn("Se conserva la vista quieta.", error);
  }
}
reducir.addEventListener("change", iniciar);
espacio.addEventListener("change", iniciar);
requestAnimationFrame(() => requestAnimationFrame(iniciar));
