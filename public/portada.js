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
  boton.setAttribute("aria-label", ingles ? (abierto ? "Close menu" : "Open menu") : (abierto ? "Cerrar menú" : "Abrir menú"));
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

const ingles = document.documentElement.lang.startsWith("en");
const proyectos = menu.querySelector('a[href="#alba-vision"]');
const omitir = menu.querySelector(".omitir");
const original = proyectos.textContent;
const capituloMovil = document.createElement("span");
capituloMovil.className = "actual";
capituloMovil.setAttribute("aria-hidden", "true");
menu.querySelector(".marca").after(capituloMovil);
const secciones = [...document.querySelectorAll(".capitulo")];
const historia = document.querySelector(".historia");
const contacto = document.querySelector(".puertas");
let actual;
function indicar() {
  const centro = scrollY + innerHeight * .5;
  const seccion = secciones.find(el => centro >= el.offsetTop && centro < el.offsetTop + el.offsetHeight);
  const zona = centro >= contacto.offsetTop ? "#contacto" :
    centro >= historia.offsetTop && centro < historia.offsetTop + historia.offsetHeight ? "#quienes-somos" : null;
  if (actual === (seccion || zona)) return;
  actual = seccion || zona;
  proyectos.textContent = seccion?.querySelector("h2").textContent || original;
  proyectos.hash = seccion?.id || "alba-vision";
  omitir.hidden = !seccion;
  capituloMovil.textContent = seccion ? proyectos.textContent : "";
  for (const a of menu.querySelectorAll("nav a")) {
    if (seccion ? a === proyectos : a.hash === zona) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}
addEventListener("scroll", indicar, { passive: true });
addEventListener("resize", indicar);
indicar();

const escuchar = document.querySelector(".escuchar");
const etiqueta = escuchar.textContent;
let motor, limite;
function detenerAudio() {
  clearTimeout(limite);
  motor?.detener();
  motor = null;
  escuchar.textContent = etiqueta;
}
if ("IntersectionObserver" in window && location.protocol !== "file:" && "speechSynthesis" in window && "AudioContext" in window) {
  const cerca = new IntersectionObserver(async entradas => {
    if (!entradas.some(e => e.isIntersecting)) return;
    cerca.disconnect();
    try {
      const audio = await import("./unblind-audio.js");
      if (!audio.soportado()) return;
      escuchar.hidden = false;
      escuchar.addEventListener("click", () => {
        if (motor) return detenerAudio();
        try {
          motor = audio.recorrido({ idioma: ingles ? "en-US" : "es-MX" });
          motor.acto(4, secciones[0].querySelector("blockquote").textContent,
            { x: 0, z: 0, giro: 0, personas: [{}, { x: 0, z: -3 }], perro: { x: .42, z: -2.5 } });
          escuchar.textContent = ingles ? "Stop audio" : "Detener audio";
          limite = setTimeout(detenerAudio, 9000);
        } catch { detenerAudio(); escuchar.hidden = true; }
      });
    } catch { /* La transcripción queda a la vista. */ }
  }, { rootMargin: "30% 0px" });
  cerca.observe(secciones[0]);
  new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) detenerAudio();
  }).observe(secciones[0]);
  document.addEventListener("visibilitychange", () => { if (document.hidden) detenerAudio(); });
  addEventListener("pagehide", detenerAudio);
}

if ("IntersectionObserver" in window && location.protocol !== "file:") {
  const fotos = new IntersectionObserver(entradas => {
    for (const { target, isIntersecting } of entradas) {
      if (!isIntersecting) continue;
      fotos.unobserve(target);
      import("./portada-lente.js").then(({ prepararLente }) => prepararLente(target, ingles))
        .catch(() => { /* Si falta la capa ilustrada se conserva la foto original. */ });
    }
  }, { rootMargin: "75% 0px" });
  document.querySelectorAll(".historia .equipo img, .hitos img").forEach(img => fotos.observe(img));
}
