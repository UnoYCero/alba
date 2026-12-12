// Los tiempos de interfaz están también en portada.css.
export const tiempos = { enlace: 160, interfaz: 320, entrada: 700, palabra: 70,
  apertura: 1100, iman: 1300, fundido: 600, pagina: 400, scrub: .8 };

const archivos = new Map();
function biblioteca(nombre) {
  if (!archivos.has(nombre)) archivos.set(nombre, new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("assets/portada/vendor/" + nombre + ".min.js", import.meta.url);
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  }));
  return archivos.get(nombre);
}

function encender(frase) {
  if (frase.querySelector("span")) return;
  const palabras = frase.textContent.trim().split(" ");
  frase.replaceChildren();
  palabras.forEach((texto, i) => {
    const palabra = document.createElement("span");
    palabra.textContent = texto;
    palabra.style.transitionDelay = i * tiempos.palabra + "ms";
    if (i) frase.append(" ");
    frase.append(palabra);
  });
}

export function animar(actualizar) {
  const control = new AbortController();
  const { signal } = control;
  let lenis, animacion, cuadro;
  const raton = matchMedia("(min-width: 761px) and (hover: hover) and (pointer: fine)");
  const saltar = document.querySelector(".saltar-ojo");
  const frases = document.querySelectorAll(".relato blockquote");
  frases.forEach(encender);

  function abrir() {
    if (scrollY || location.hash) return;
    try {
      if (sessionStorage.getItem("alba-ojo")) return;
      sessionStorage.setItem("alba-ojo", "1");
    } catch { return; }
    const inicio = performance.now();
    saltar.hidden = false;
    function terminar() {
      cancelAnimationFrame(cuadro);
      if (document.activeElement === saltar) document.querySelector(".atajos a").focus({ preventScroll: true });
      saltar.hidden = true;
      actualizar({ apertura: 1 });
    }
    function paso(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / tiempos.apertura));
      if (t === 1 || scrollY) return terminar();
      actualizar({ apertura: 1 - (1 - t) ** 3 });
      cuadro = requestAnimationFrame(paso);
    }
    saltar.addEventListener("click", terminar, { signal });
    paso(inicio);
  }

  const inclinar = (x, y) => actualizar({ giro: [x, y].map(v => Math.max(-1, Math.min(1, v)) * .0436) });
  window.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse" && raton.matches) inclinar(e.clientX * 2 / innerWidth - 1, 1 - e.clientY * 2 / innerHeight);
  }, { signal, passive: true });
  if (/Android/i.test(navigator.userAgent)) {
    let base;
    window.addEventListener("deviceorientation", e => {
      if (e.beta == null || e.gamma == null) return;
      base ??= e.beta;
      inclinar(e.gamma / 30, (base - e.beta) / 30);
    }, { signal, passive: true });
  }

  async function suavizar() {
    lenis?.destroy();
    lenis = null;
    if (!raton.matches || navigator.maxTouchPoints) return;
    await biblioteca("lenis");
    if (!signal.aborted && raton.matches && !lenis) {
      lenis = new window.Lenis({ autoRaf: true, anchors: false, lerp: .16 });
    }
  }
  async function seguir() {
    await biblioteca("gsap");
    await biblioteca("ScrollTrigger");
    if (signal.aborted) return;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const recorrido = { y: 0 };
    const fin = () => document.querySelector(".dia").offsetTop;
    animacion = gsap.to(recorrido, {
      y: fin, ease: "none",
      onUpdate: () => actualizar({ y: recorrido.y }),
      scrollTrigger: { start: 0, end: fin, invalidateOnRefresh: true, scrub: tiempos.scrub }
    });
  }
  const fallo = () => console.warn("El viaje sigue con el desplazamiento del navegador.");
  abrir();
  raton.addEventListener("change", () => suavizar().catch(fallo), { signal });
  suavizar().catch(fallo);
  if (scrollY) seguir().catch(fallo);
  else window.addEventListener("scroll", () => seguir().catch(fallo), { once: true, signal });
  return () => {
    control.abort();
    cancelAnimationFrame(cuadro);
    saltar.hidden = true;
    animacion?.scrollTrigger.kill();
    animacion?.kill();
    lenis?.destroy();
    actualizar({ y: null, giro: [0, 0], apertura: 1 });
  };
}
