import { crearNube } from "./portada-nube.js";

import { animar, tiempos } from "./movimiento.js";

const formas = ["ojo", "calle", "quarks", "cocina"];
const tramo = (n, a, b) => Math.max(0, Math.min(1, (n - a) / (b - a)));
const suave = x => x * x * (3 - 2 * x);
const mezclar = (a, b, t) => a + (b - a) * t;

function reticula(foto) {
  const columnas = 76, filas = 114, paso = 8;
  const muestra = document.createElement("canvas");
  muestra.width = columnas;
  muestra.height = filas;
  const contexto = muestra.getContext("2d");
  contexto.drawImage(foto, 0, 0, columnas, filas);
  const pixeles = contexto.getImageData(0, 0, columnas, filas).data;
  muestra.width *= paso;
  muestra.height *= paso;
  contexto.fillStyle = "#8fb2ff";
  for (let fila = 0; fila < filas; fila++) {
    for (let col = 0; col < columnas; col++) {
      const k = (fila * columnas + col) * 4;
      const luz = (.3 * pixeles[k] + .59 * pixeles[k + 1] + .11 * pixeles[k + 2]) / 255;
      contexto.beginPath();
      contexto.arc((col + .5) * paso, (fila + .5) * paso, paso * .48 * Math.sqrt(.07 + .93 * luz), 0, Math.PI * 2);
      contexto.fill();
    }
  }
  const puntos = new Image();
  puntos.className = "reticula";
  puntos.alt = "";
  puntos.src = muestra.toDataURL();
  return puntos;
}

export function montar() {
  const escenario = document.querySelector(".escenario");
  const lienzo = escenario.querySelector("canvas");
  const movil = matchMedia("(max-width:760px)");
  const nube = crearNube(lienzo, movil.matches || matchMedia("(pointer:coarse)").matches);
  const ojo = document.querySelector(".ojo");
  const capitulos = [...document.querySelectorAll(".capitulo")];
  const marcas = [...escenario.querySelectorAll(".marcas")];
  const modulo = escenario.querySelector(".modulo");
  const recorrido = document.querySelector(".ruta").cloneNode(true);
  const linea = recorrido.querySelector("path");
  linea.setAttribute("pathLength", "1");
  linea.style.strokeDasharray = "1";
  marcas[2].prepend(recorrido);
  const foto = document.querySelector(".calle img").cloneNode();
  foto.loading = "eager";
  foto.alt = "";
  let puntos;
  async function revelarFoto() {
    await foto.decode();
    puntos = reticula(foto);
    escenario.querySelector(".revelado").append(puntos, foto);
  }

  let activo = false, fallo = false, listo = false;
  let centros, origen, destino, finViaje;
  let pendiente = 0, inicioIman = null, iman = 1;
  let apertura = 1, giro = [0, 0], desplazamiento = null, detener;
  function actualizar(estado) {
    if ("y" in estado) desplazamiento = estado.y;
    if ("apertura" in estado) apertura = estado.apertura;
    if ("giro" in estado) giro = estado.giro;
    solicitar();
  }
  const cargar = indice => nube.cargar(formas[indice]);

  function medir() {
    const caja = ojo.getBoundingClientRect();
    origen = { x: caja.left + caja.width / 2, y: caja.top + scrollY + caja.height / 2, ancho: caja.width };
    const ancho = capitulos[0].clientWidth;
    const w = movil.matches ? Math.min(ancho, innerHeight * .45) : Math.min(ancho * .55, innerHeight * .98);
    const h = movil.matches ? Math.min(w * .88, innerHeight * .35) : w * 880 / 1120;
    destino = { x: innerWidth / 2 + (movil.matches ? 0 : ancho * .23),
      y: movil.matches ? 80 + h / 2 : innerHeight * .52, w, h };
    escenario.style.width = w + "px";
    escenario.style.height = h + "px";
    centros = [0, ...capitulos.map(el => el.offsetTop + el.offsetHeight / 2 - innerHeight / 2 - 32)];
    finViaje = document.querySelector(".dia").offsetTop;
    solicitar();
  }

  function progreso(y) {
    const i = centros.findIndex(v => v > y);
    if (i < 0) return 3;
    if (!i) return 0;
    return i - 1 + tramo(y, centros[i - 1], centros[i]);
  }

  function solicitar() {
    if (activo && !pendiente) pendiente = requestAnimationFrame(pintar);
  }
  function pintar(ahora) {
    pendiente = 0;
    if (!activo || !listo) return;
    const y = scrollY;
    // Los saltos de teclado y las anclas no deben esperar a la animación.
    const p = progreso(desplazamiento == null || Math.abs(desplazamiento - y) > innerHeight * .25 ? y : desplazamiento);
    capitulos.forEach((el, i) => el.classList.toggle("encendido", p >= i + .75 && p < i + 1.48));
    const salida = Math.max(0, y + innerHeight - finViaje);
    escenario.hidden = salida >= innerHeight;
    if (escenario.hidden) return;
    const entrada = suave(tramo(p, .08, .80));
    const x = mezclar(origen.x, destino.x, entrada);
    const alto = mezclar(origen.y - y * .44, destino.y, entrada) - salida;
    const escala = mezclar(origen.ancho / destino.w, 1, entrada);
    escenario.style.transform = `translate3d(${x - destino.w / 2}px,${alto - destino.h / 2}px,0) scale(${escala})`;

    const i = Math.min(2, Math.floor(p));
    const avance = i === 0 ? tramo(p, .14, .75) : tramo(p - i, .20, .78);
    const desde = formas[i], hasta = formas[avance ? i + 1 : i];
    if (p < 1.66) {
      inicioIman = null;
      iman = 1;
    } else if (p >= 1.78 && iman !== 0) {
      inicioIman ??= ahora;
      const t = tramo(ahora - inicioIman, 0, tiempos.iman);
      iman = 1 - suave(tramo(t, 0, .82)) - .018 * Math.sin(Math.PI * tramo(t, .82, 1));
      if (t < 1) solicitar();
      else iman = 0;
    }
    if (p > 2.16) iman = 0;
    const iris = Math.sin(Math.PI * tramo(p, .05, .74));
    const dibujado = nube.pintar({ desde, hasta, avance, apertura, iris, iman, giro });
    document.body.classList.toggle("respaldo", !dibujado || (!puntos && p > .85 && p < 1.35));
    if (!dibujado) {
      escenario.hidden = true;
      return;
    }
    const revelar = suave(tramo(p, .85, 1.01)) * (1 - suave(tramo(p, 1.13, 1.32)));
    const color = suave(tramo(revelar, .35, 1));
    // El titular pasa frente al iris. Atenuar los puntos conserva su contraste.
    const cruce = suave(tramo(p, .13, .27)) * (1 - suave(tramo(p, .59, .76)));
    lienzo.style.opacity = (1 - revelar) * (1 - cruce * .64);
    if (puntos) puntos.style.opacity = Math.min(1, revelar * 2) * (1 - color);
    foto.style.opacity = color;
    foto.style.setProperty("--radio", (color * 6).toFixed(2) + "px");
    capitulos[0].style.setProperty("--foto", color);
    marcas[0].style.opacity = tramo(p, .60, .74) * (1 - tramo(p, .86, .97));
    marcas[1].style.opacity = tramo(p, 1.65, 1.8) * (1 - tramo(p, 2.19, 2.38));
    modulo.style.left = (42 - 18 * iman) + "%";
    modulo.style.top = (54 + 13 * iman) + "%";
    marcas[2].style.opacity = tramo(p, 2.68, 2.85);
    linea.style.strokeDashoffset = 1 - tramo(p, 2.69, 2.98);
  }

  function pausar() {
    activo = false;
    detener?.();
    cancelAnimationFrame(pendiente);
    pendiente = 0;
    document.body.classList.remove("con-nube", "respaldo");
    escenario.hidden = true;
  }
  function recuperar(error) {
    fallo = true;
    pausar();
    console.warn("Se muestra el recorrido quieto.", error);
  }
  async function activar() {
    if (fallo || activo) return;
    activo = true;
    try {
      await cargar(0);
      if (!activo) return;
      document.body.classList.add("con-nube");
      medir();
      listo = true;
      detener = animar(actualizar);
      solicitar();
      if (!puntos) {
        const proximos = new IntersectionObserver(entradas => {
          for (const entrada of entradas) {
            if (!entrada.isIntersecting) continue;
            proximos.unobserve(entrada.target);
            cargar(capitulos.indexOf(entrada.target) + 1).then(solicitar, recuperar);
          }
        }, { rootMargin: "75% 0px" });
        capitulos.forEach(el => proximos.observe(el));
        await revelarFoto();
        solicitar();
      }
    } catch (error) {
      recuperar(error);
    }
  }
  lienzo.addEventListener("webglcontextlost", recuperar);
  window.addEventListener("scroll", solicitar, { passive: true });
  new ResizeObserver(() => { if (activo && listo) medir(); }).observe(document.querySelector("main"));
  window.addEventListener("resize", () => { if (activo && listo) medir(); });
  return { activar, pausar };
}
