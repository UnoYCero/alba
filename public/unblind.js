// UNBLIND: el recorrido a oscuras, la calle real, el amanecer, los lentes por dentro y la historia.

const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;
// La misma página sirve en español y en inglés (public/en/): el idioma sale de <html lang>.
const EN = document.documentElement.lang === "en";
const t = (es, en) => (EN ? en : es);
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, a, b) => limitar((p - a) / (b - a));
const soporta3D = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();
// Pantallas muy bajas (un teléfono acostado): las escenas fijas no caben y se leen de corrido
const muyBaja = () => innerHeight < 520;

// El audio 3D (motor de Asion): se pide cuando su sección se acerca, para que al tocar el botón
// el sonido arranque dentro del toque, como lo exige el navegador
let audio3D = null;
const pedirAudio3D = () => (audio3D ||= import("./unblind-audio.js").then((m) => (m.soportado() ? m : null)).catch(() => null));
const alAcercarse = (el, fn) => new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); fn(); } }, { rootMargin: "100% 0px" }).observe(el);
// Avance de una sección fija: 0 cuando su borde de arriba toca el de la pantalla, 1 cuando se suelta
const avanceDe = (seccion) => { const r = seccion.getBoundingClientRect(); return limitar(-r.top / Math.max(1, r.height - innerHeight)); };
const inicioDe = (seccion) => seccion.getBoundingClientRect().top + scrollY;

const nav = document.querySelector("[data-nav]");

// ── El recorrido a oscuras ──
// Los mismos cortes que unblind-recorrido.js (ACTOS): el texto se muestra aunque el 3D no cargue
const ACTOS = [0, 0.06, 0.24, 0.43, 0.6, 0.77];
const actoEn = (p) => ACTOS.reduce((n, de, i) => (p >= de ? i : n), 0);
const recorrido = (function recorrido() {
  const seccion = document.querySelector("[data-recorrido]");
  if (!seccion) return null;
  const pin = seccion.querySelector(".ub-r-pin");
  const lienzo = seccion.querySelector(".ub-r-lienzo");
  const actos = [...seccion.querySelectorAll("[data-acto]")];
  const lectura = seccion.querySelector("[data-lectura]");
  const marcas = seccion.querySelector(".ub-r-marcas");
  const boton = seccion.querySelector("[data-sonido]");
  const foto = seccion.querySelector(".ub-real-foto");
  const dichos = actos.map((a) => a.querySelector(".ub-dicho"));

  // Cada palabra de lo que dice UNBLIND aparece a su tiempo, como si la fuera diciendo
  dichos.forEach((d) => {
    if (!d) return;
    const palabras = d.textContent.trim().split(/\s+/);
    d.setAttribute("aria-label", d.textContent.trim());
    d.innerHTML = palabras.map((w, i) => `<span aria-hidden="true" style="--i:${i}">${w}</span>`).join(" ");
  });

  // Sin 3D o en una pantalla muy baja: los actos se leen uno debajo de otro, con la foto al final
  if (!soporta3D || muyBaja()) { seccion.classList.add("corrida"); return null; }
  seccion.classList.add("fija");

  let p = 0, acto = -1, mundo = null, voz = null;
  const marcarActo = (n) => {
    if (n === acto) return;
    acto = n;
    actos.forEach((a) => a.classList.toggle("activo", Number(a.dataset.acto) === n));
    if (voz) voz.acto(n, decir(n), mundo?.estado());
  };
  // El amanecer: la noche se levanta cuando ya se ve la foto; luego aparece su texto
  const aplicar = () => {
    p = avanceDe(seccion);
    marcarActo(actoEn(p));
    const noche = 1 - tramo(p, 0.855, 0.92);
    seccion.style.setProperty("--noche", noche.toFixed(3));
    seccion.style.setProperty("--puntos", tramo(p, 0.785, 0.83).toFixed(3));
    seccion.style.setProperty("--foto", tramo(p, 0.815, 0.86).toFixed(3));
    seccion.classList.toggle("amanecio", p > 0.915);
    mundo?.avanzar(p);
  };
  addEventListener("scroll", aplicar, { passive: true });
  addEventListener("resize", aplicar);
  aplicar();

  // La foto real en puntos: una retícula de puntos cuyo tamaño sigue la luz de la foto
  const img = foto.querySelector("img");
  const puntos = document.createElement("canvas");
  puntos.className = "ub-real-puntos";
  puntos.setAttribute("aria-hidden", "true");
  foto.append(puntos);
  const dibujarPuntos = () => {
    const r = foto.getBoundingClientRect();
    if (!img.naturalWidth || r.width < 10) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    puntos.width = Math.round(r.width * dpr); puntos.height = Math.round(r.height * dpr);
    const paso = Math.max(5, Math.round(r.width / 64)) * dpr;
    const cols = Math.ceil(puntos.width / paso), filas = Math.ceil(puntos.height / paso);
    const muestra = document.createElement("canvas");
    muestra.width = cols; muestra.height = filas;
    const m = muestra.getContext("2d", { willReadFrequently: true });
    m.drawImage(img, 0, 0, cols, filas);
    const d = m.getImageData(0, 0, cols, filas).data;
    const c = puntos.getContext("2d");
    c.clearRect(0, 0, puntos.width, puntos.height);
    c.fillStyle = "#8fb2ff";
    for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 4, luz = (0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]) / 255;
      const radio = paso * 0.5 * Math.sqrt(0.08 + 0.92 * luz);
      c.beginPath(); c.arc((i + 0.5) * paso, (j + 0.5) * paso, radio, 0, Math.PI * 2); c.fill();
    }
  };
  // La foto se pide cuando el recorrido ya va avanzado
  new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); img.loading = "eager"; } }, { rootMargin: "300% 0px" }).observe(foto);
  img.addEventListener("load", dibujarPuntos);
  if (img.complete) dibujarPuntos();
  new ResizeObserver(dibujarPuntos).observe(foto);

  // La escena en puntos: se pide de inmediato (es la portada); si no carga, quedan el texto y la foto
  import("./unblind-recorrido.js")
    .then((mod) => {
      mundo = mod.montarRecorrido({ lienzo, marcas, lectura, EN, reducir, cortes: ACTOS });
      mundo.avanzar(p);
      seccion.classList.add("con-3d");
    })
    .catch((err) => { console.warn("No se pudo cargar el recorrido en 3D:", err); seccion.classList.add("sin-3d"); });

  // Los enlaces a un acto llevan a su lugar en el recorrido (el texto está fijo, no se puede saltar a él)
  const irA = (n, suave = true) => {
    const largo = seccion.offsetHeight - innerHeight;
    const meta = n === 0 ? 0 : (ACTOS[n] + (n === 5 ? 0.16 : 0.035)) * largo;
    scrollTo({ top: inicioDe(seccion) + meta, behavior: suave && !reducir ? "smooth" : "auto" });
  };
  document.querySelectorAll('a[href^="#acto-"]').forEach((a) => a.addEventListener("click", (e) => {
    const n = Number(a.getAttribute("href").slice(6));
    if (!(n >= 1 && n <= 5)) return;
    e.preventDefault();
    irA(n);
    history.replaceState(null, "", a.getAttribute("href"));
  }));
  const desdeDireccion = /^#acto-(\d)$/.exec(location.hash);
  if (desdeDireccion) addEventListener("load", () => irA(Number(desdeDireccion[1]), false), { once: true });

  // ── El sonido: la voz dice lo de cada acto y cada cosa suena desde donde está ──
  const decir = (n) => (dichos[n]?.getAttribute("aria-label") || "").replace(/[«»“”]/g, "");
  const texto = boton.querySelector("span");
  let cuadro = 0;
  const seguir = () => { cuadro = 0; if (!voz) return; voz.seguir(mundo?.estado()); cuadro = requestAnimationFrame(seguir); };
  const apagar = () => {
    voz?.detener(); voz = null;
    cancelAnimationFrame(cuadro);
    boton.setAttribute("aria-pressed", "false");
    texto.textContent = t("Escúchalo con audífonos", "Listen with headphones");
  };
  pedirAudio3D().then((m) => {
    if (!m) return;
    boton.hidden = false;
    boton.addEventListener("click", () => {
      if (voz) return apagar();
      voz = m.recorrido({ idioma: EN ? "en-US" : "es-MX" });
      voz.acto(acto, decir(acto), mundo?.estado());
      boton.setAttribute("aria-pressed", "true");
      texto.textContent = t("Apagar el sonido", "Turn the sound off");
      seguir();
    });
    // Se calla al salir del recorrido o al esconder la pestaña
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && voz) apagar(); }).observe(pin);
    document.addEventListener("visibilitychange", () => { if (document.hidden && voz) apagar(); });
  });

  return { seccion, avance: () => p };
})();

// ── El cielo de la página: un solo fondo pintado de arriba abajo, sin cortes entre secciones.
// De día desde los lentes por dentro hasta «Sigue con…»; de noche en el contacto y el pie. Durante
// el recorrido manda su propia noche, que se levanta al ver la foto real. ──
(function cielo() {
  const fondo = document.querySelector(".cielo-alba");
  const sigue = document.querySelector(".sigue");
  const contacto = document.getElementById("contacto");
  if (!fondo || !sigue || !contacto) return;
  fondo.classList.add("cielo-pagina");
  document.body.classList.add("pagina-continua");
  const DIA = [244, 246, 250], NOCHE = [3, 8, 26];
  const pintar = () => {
    // El degradado ocupa el aire entre el último enlace de «Sigue con…» y el título del contacto
    const a = sigue.getBoundingClientRect().bottom + scrollY - 70;
    const b = contacto.getBoundingClientRect().top + scrollY + 100;
    // El paso del día a la noche sigue una curva suave (sin escalón visible)
    const pasos = Array.from({ length: 11 }, (_, i) => {
      const k = i / 10, s = (1 - Math.cos(Math.PI * k)) / 2;
      const c = DIA.map((v, j) => Math.round(v + (NOCHE[j] - v) * s));
      return `rgb(${c.join(",")}) ${(a + (b - a) * k).toFixed(0)}px`;
    });
    fondo.style.background = `linear-gradient(180deg, rgb(${DIA}) 0px, ${pasos.join(", ")}, rgb(${NOCHE}) 100%)`;
  };
  pintar();
  new ResizeObserver(pintar).observe(document.body);
})();

// ── El menú: claro sobre el día, oscuro sobre la noche ──
(function menuSegunCielo() {
  if (!nav) return;
  const temas = [...document.querySelectorAll("main > section")];
  const revisar = () => {
    const y = 40;
    const bajo = temas.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
    let claro = !!bajo?.classList.contains("tema-dia");
    const sec = document.querySelector("[data-recorrido]");
    if (bajo && bajo === sec) {
      // En el recorrido manda su noche; de corrido, sólo la foto real está de día
      const real = sec.querySelector(".ub-real").getBoundingClientRect();
      claro = sec.classList.contains("fija") ? (recorrido?.avance() ?? 0) > 0.89 : real.top + 0.3 * innerHeight <= y;
    }
    nav.classList.toggle("claro", claro);
  };
  addEventListener("scroll", revisar, { passive: true });
  addEventListener("resize", revisar);
  revisar();
})();

// ── Por dentro: los lentes en 3D guiados por el avance de la sección ──
// El modelo sólo se pide cuando la sección se acerca. Con «menos movimiento» o sin 3D, la
// sección se lee corrida con la imagen del despiece.
(function porDentro() {
  const seccion = document.querySelector("[data-despiece]");
  if (!seccion) return;
  const escena = seccion.querySelector(".ub-despiece-escena");
  const lienzo = seccion.querySelector(".ub-lienzo");
  const etapas = [...seccion.querySelectorAll("[data-etapa]")];
  const partes = [...seccion.querySelectorAll("[data-pieza]")];
  const pasos = [...seccion.querySelectorAll("[data-paso]")];
  const pasosTaller = [...seccion.querySelectorAll(".ub-taller li")];
  const guia = seccion.querySelector(".ub-guia");
  const lineas = [...guia.querySelectorAll("line")], puntos = [...guia.querySelectorAll("circle")];
  const rotulo = seccion.querySelector(".ub-rotulo");
  const ve = seccion.querySelector(".ub-ve"), dicho = seccion.querySelector(".ub-dicho-3d");
  const abrirExplorar = seccion.querySelector("[data-explorar-abrir]");
  const capa = document.querySelector("[data-explorar]");
  if (reducir || !soporta3D) { seccion.classList.add("corrida"); return; }

  // Lo que dice cada pieza (nombre, qué hace, medida), tomado del texto de la lista
  const info = Object.fromEntries(partes.map((li) => [li.dataset.pieza, {
    nombre: li.querySelector("b").textContent, texto: li.querySelector("span").textContent, medida: li.querySelector("small")?.textContent || "",
  }]));
  // El avance cuenta sólo el tramo en que la escena está fija (sin los márgenes del fundido)
  const avance = () => {
    const r = seccion.getBoundingClientRect();
    const estilo = getComputedStyle(seccion);
    const arriba = parseFloat(estilo.paddingTop), abajo = parseFloat(estilo.paddingBottom);
    return Math.min(1, Math.max(0, (-r.top - arriba) / (r.height - arriba - abajo - innerHeight)));
  };
  let etapaActual = "";
  const alAvance = ({ p, foco, enFoco, pulso, anclas }) => {
    const etapa = p < 0.285 ? "armado" : p < 0.705 ? "piezas" : "pulso";
    if (etapa !== etapaActual) { etapaActual = etapa; etapas.forEach((e) => e.classList.toggle("activa", e.dataset.etapa === etapa)); }
    partes.forEach((li) => li.classList.toggle("activa", li.dataset.pieza === foco));
    // Mientras se abren, el texto dice qué está pasando (los mismos tiempos que unblind-3d.js)
    const taller = [0.075, 0.1, 0.135, 0.16, 0.185, 0.24].filter((x) => p >= x).length - 1;
    pasosTaller.forEach((li, i) => li.classList.toggle("activa", i === taller));
    seccion.classList.toggle("abriendo", taller >= 0 && etapa === "armado");
    const paso = pulso.dice > 0 ? "dice" : pulso.entiende > 0 ? "entiende" : etapa === "pulso" ? "ve" : null;
    pasos.forEach((li) => li.classList.toggle("activa", li.dataset.paso === paso));
    ve.classList.toggle("visible", pulso.ve > 0.12 && p < 0.995);
    ve.classList.toggle("cajas", pulso.entiende > 0.25);
    dicho.classList.toggle("visible", pulso.dice > 0.55 && p < 0.995);
    // La ficha de la pieza (nombre y medida), a un lado, con una línea fina hasta cada pieza
    if (anclas && foco && enFoco > 0.05) {
      const ancho = escena.clientWidth, alto = escena.clientHeight;
      rotulo.querySelector("b").textContent = info[foco].nombre;
      rotulo.querySelector("small").textContent = info[foco].medida;
      const w = rotulo.offsetWidth, h = rotulo.offsetHeight;
      // La ficha va arriba a la derecha de la pieza (en celular, arriba, centrada)
      const a = anclas[0];
      const lx = Math.min(ancho - w - 4, Math.max(4, celular() ? (ancho - w) / 2 : a.x + Math.min(160, ancho * 0.16)));
      const ly = Math.max(4, Math.min(alto - h - 4, a.y - Math.min(170, alto * 0.24) - h));
      rotulo.style.transform = `translate(${lx}px, ${ly}px)`;
      rotulo.style.opacity = enFoco;
      lineas.forEach((ln, i) => {
        const an = anclas[i];
        // Sólo si la pieza está dentro de la escena (en el súper zoom, la pareja suele quedar fuera)
        const ver = !!an && an.x > 0 && an.x < ancho && an.y > 0 && an.y < alto;
        ln.style.display = puntos[i].style.display = ver ? "" : "none";
        if (!ver) return;
        ln.setAttribute("x1", Math.min(Math.max(an.x, lx), lx + w)); ln.setAttribute("y1", ly + h);
        ln.setAttribute("x2", an.x); ln.setAttribute("y2", an.y);
        puntos[i].setAttribute("cx", an.x); puntos[i].setAttribute("cy", an.y);
      });
      guia.style.opacity = enFoco;
    } else {
      rotulo.style.opacity = 0;
      guia.style.opacity = 0;
    }
  };
  const celular = () => matchMedia("(max-width: 760px)").matches;

  let visor = null;
  const iniciar = () => import("./unblind-3d.js")
    .then((m) => {
      visor = m.montarDespiece({ escena, lienzo, urlModelo: new URL("assets/unblind/lentes.glb", import.meta.url).href, alAvance });
      visor.avanzar(avance());
      return visor.listo;
    })
    .then(() => { escena.classList.add("con-3d"); if (abrirExplorar && capa) abrirExplorar.hidden = false; })
    .catch((err) => { console.warn("No se pudo cargar el modelo 3D de UNBLIND:", err); seccion.classList.add("corrida"); });
  new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); iniciar(); } }, { rootMargin: "120% 0px" }).observe(seccion);
  addEventListener("scroll", () => visor?.avanzar(avance()), { passive: true });
  addEventListener("resize", () => visor?.avanzar(avance()));

  // ── Explorar en 3D: el mismo lienzo pasa a una capa a pantalla completa ──
  if (!abrirExplorar || !capa) return;
  // La capa va en el body: dentro del contenido quedaría debajo del menú flotante
  document.body.append(capa);
  const lugar = capa.querySelector("[data-explorar-escena]");
  const separar = capa.querySelector("[data-separar]");
  const cerrar = capa.querySelector("[data-cerrar-explorar]");
  const ficha = capa.querySelector(".ub-explorar-ficha");
  const mostrarFicha = (pieza) => {
    if (!pieza) { ficha.classList.remove("visible"); return; }
    const d = info[pieza];
    ficha.innerHTML = `<b>${d.nombre}</b><span>${d.texto}</span><small>${d.medida}</small>`;
    ficha.classList.add("visible");
  };
  const abrir = () => {
    capa.hidden = false;
    document.documentElement.classList.add("explorando");
    // Mientras se explora, lo de fondo no se puede enfocar: el tabulador se queda en la capa
    [...document.body.children].forEach((el) => { if (el !== capa) el.inert = true; });
    lugar.append(lienzo);
    visor.explorar.abrir(mostrarFicha);
    separar.setAttribute("aria-pressed", "false"); separar.textContent = t("Separar piezas", "Take it apart");
    mostrarFicha(null);
    cerrar.focus();
  };
  const salir = () => {
    visor.explorar.cerrar();
    escena.insertBefore(lienzo, guia);
    capa.hidden = true;
    document.documentElement.classList.remove("explorando");
    [...document.body.children].forEach((el) => { el.inert = false; });
    visor.avanzar(avance());
    abrirExplorar.focus();
  };
  abrirExplorar.addEventListener("click", abrir);
  cerrar.addEventListener("click", salir);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !capa.hidden) salir(); });
  separar.addEventListener("click", () => {
    const si = separar.getAttribute("aria-pressed") !== "true";
    separar.setAttribute("aria-pressed", String(si));
    separar.textContent = si ? t("Armar de nuevo", "Put it back together") : t("Separar piezas", "Take it apart");
    visor.explorar.separar(si);
  });
})();

// ── Te lo dice: con audífonos, cada cosa que reconoció en la calle suena desde donde está en la
// foto, después de que el LiDAR avisa que algo se acerca de frente. También en la versión corrida. ──
(function teLoDice() {
  const seccion = document.querySelector("[data-despiece]");
  const boton = seccion?.querySelector("[data-oir]");
  if (!boton) return;
  const paso = boton.closest("[data-paso]");
  const texto = boton.querySelector("span");
  const cajas = [...seccion.querySelectorAll(".ub-ve .caja")];
  // La foto abarca unos 60 grados: el centro de cada recuadro da el ángulo; el perro, más bajo y más cerca
  const cosas = cajas.map((c) => {
    const v = (n) => parseFloat(c.style.getPropertyValue(n));
    const perro = c.dataset.cosa === "perro";
    return { tipo: c.dataset.cosa, angulo: (v("--x") + v("--w") / 2 - 0.5) * 60, distancia: perro ? 2.5 : 3.5, alto: perro ? -1 : 0 };
  });
  let calle = null;
  const alDetener = () => {
    calle = null;
    cajas.forEach((c) => c.classList.remove("suena"));
    boton.setAttribute("aria-pressed", "false");
    texto.textContent = t("Escuchar otra vez", "Listen again");
  };
  alAcercarse(seccion, () => pedirAudio3D().then((m) => {
    if (!m) return;
    boton.hidden = false;
    boton.addEventListener("click", () => {
      if (calle) return calle.detener();
      calle = m.calle({ cosas, alDetener, alSonar: (i) => cajas.forEach((c, j) => c.classList.toggle("suena", j === i)) });
      boton.setAttribute("aria-pressed", "true");
      texto.textContent = t("Detener", "Stop");
    });
    // Se calla si la animación deja el paso «Te lo dice» o la pestaña se esconde
    addEventListener("scroll", () => { if (calle && !seccion.classList.contains("corrida") && !paso.classList.contains("activa")) calle.detener(); }, { passive: true });
    document.addEventListener("visibilitychange", () => { if (document.hidden) calle?.detener(); });
  }));
})();

// ── Cómo llegamos aquí: la fila de años corre de lado mientras bajas ──
(function historia() {
  const seccion = document.querySelector("[data-historia]");
  const fila = seccion?.querySelector("[data-fila]");
  if (!fila) return;
  if (reducir || muyBaja()) { seccion.classList.add("corrida"); return; }
  seccion.classList.add("fija");
  let sobra = 0;
  const medir = () => {
    seccion.classList.toggle("corrida", muyBaja());
    if (muyBaja()) { seccion.style.height = ""; fila.style.transform = ""; return; }
    // Lo que la fila sobresale de la pantalla es lo que hay que recorrer (más un respiro al final)
    sobra = Math.max(0, fila.scrollWidth - fila.clientWidth);
    seccion.style.height = `${innerHeight + sobra * 1.1 + innerHeight * 0.25}px`;
    mover();
  };
  const mover = () => {
    if (seccion.classList.contains("corrida")) return;
    const r = seccion.getBoundingClientRect();
    const k = limitar(-r.top / Math.max(1, r.height - innerHeight) / 0.9);
    fila.style.transform = `translate3d(${(-k * sobra).toFixed(1)}px, 0, 0)`;
  };
  addEventListener("scroll", mover, { passive: true });
  addEventListener("resize", medir);
  new ResizeObserver(medir).observe(fila);
  // Si alguien llega con el tabulador a un enlace de la fila, la página baja hasta mostrarlo
  fila.addEventListener("focusin", (e) => {
    const li = e.target.closest("li");
    if (!li || !sobra) return;
    const k = limitar((li.offsetLeft - fila.clientWidth * 0.3) / sobra);
    scrollTo({ top: inicioDe(seccion) + k * 0.9 * (seccion.offsetHeight - innerHeight), behavior: "auto" });
  });
  medir();
})();
