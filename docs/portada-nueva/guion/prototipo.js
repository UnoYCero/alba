const lienzo = document.querySelector("canvas");
const barra = document.querySelector("input");
const boton = document.querySelector("button");
const foto = document.querySelector("#foto");
const respaldo = document.querySelector("#respaldo");
const ruta = document.querySelector("path");
const etiqueta = document.querySelector("figcaption");
const titulo = document.querySelector("h1");
const frase = document.querySelector("#frase");
const reloj = document.querySelector("output");
const reducir = matchMedia("(prefers-reduced-motion: reduce)");
const fin = Number(barra.max);
const inicio = 0;
let instante = inicio;
let cuadro = 0;
let primeraVez = true;
let dibujar;
try {
  dibujar = crearNube(lienzo);
} catch (error) {
  console.warn("Se usarán los respaldos de la escena.", error);
}

function tramo(t, a, b) {
  return Math.min(1, Math.max(0, (t - a) / (b - a)));
}
function suave(t) {
  return t * t * (3 - 2 * t);
}

function posicion(t) {
  if (t < 2700) {
    return { desde: "ojo", hasta: "calle", avance: tramo(t, 1450, 2700),
      apertura: suave(tramo(t, 0, 1100)), iris: Math.sin(Math.PI * tramo(t, 1250, 2450)) };
  }
  if (t < 6900) {
    return { desde: "calle", hasta: "lentes", avance: tramo(t, 5000, 6900),
      iman: suave(tramo(t, 6250, 6900)) };
  }
  if (t < 8500) {
    const u = tramo(t, 6900, 8200);
    // Un deslizamiento corto, una llegada firme y un solo asentamiento.
    const iman = 1 - suave(tramo(u, 0, .82)) - .018 * Math.sin(Math.PI * tramo(u, .82, 1));
    return { desde: "lentes", iman };
  }
  return { desde: "lentes", hasta: "cocina", avance: tramo(t, 8500, 10400) };
}

const textos = {
  ojo: ["Alba Vision", "Más allá de lo visible.", ""],
  calle: ["UNBLIND", "«Tres personas vienen hacia ti. Al centro, Omar, con su perro guía.»", "Ilustración"],
  lentes: ["Quarks", "Un imán uniría la cámara a la patilla.", "Concepto"],
  cocina: ["Vision Ops", "Una persona esperó 41 segundos en la fila y se fue.", "Recreación"],
};
function mostrar(t) {
  instante = t;
  const estado = posicion(t);
  const forma = estado.avance > .5 ? estado.hasta : estado.desde;
  const quieto = reducir.matches || !dibujar;
  const [nombre, texto, marca] = textos[forma];
  const revelado = quieto ? Number(forma === "calle") :
    suave(tramo(t, 3350, 4120)) * (1 - suave(tramo(t, 4490, 5000)));
  titulo.textContent = nombre;
  frase.textContent = texto;
  etiqueta.textContent = revelado > .7 ? "Esta calle es real." : marca;
  etiqueta.hidden = !marca;
  foto.hidden = !revelado;
  foto.style.opacity = revelado;
  lienzo.style.opacity = 1 - revelado;
  respaldo.hidden = !quieto || forma === "calle";
  lienzo.hidden = quieto;
  document.querySelector("#aviso").hidden = !quieto;
  if (quieto) {
    if (forma !== "calle") respaldo.src = "../../../public/assets/portada/" + forma + ".webp";
  } else {
    dibujar(estado);
  }
  const ancho = lienzo.clientWidth, alto = lienzo.clientHeight;
  const escala = Math.min(ancho * .46, alto * .61);
  const camino = escena.ruta.map(([x, y]) => [ancho / 2 + escala * x, alto / 2 - escala * y]);
  ruta.setAttribute("d", "M" + camino.join(" L"));
  ruta.style.strokeDasharray = "1";
  ruta.style.strokeDashoffset = quieto ? 1 : 1 - tramo(t, 10400, 11600);
  barra.value = t;
  const tiempo = (t / 1000).toFixed(1).replace(".", ",");
  reloj.textContent = tiempo + " / 12 s";
  barra.setAttribute("aria-valuetext", nombre + ", " + tiempo + " segundos");
}

function parar() {
  cancelAnimationFrame(cuadro);
  cuadro = 0;
  boton.textContent = instante >= fin ? "Repetir" : "Reproducir";
}

boton.addEventListener("click", () => {
  if (cuadro) return parar();
  if (instante >= fin || primeraVez) mostrar(inicio);
  primeraVez = false;
  const origen = performance.now() - instante;
  function avanzar(ahora) {
    mostrar(Math.min(fin, Math.max(0, ahora - origen)));
    if (instante >= fin) return parar();
    cuadro = requestAnimationFrame(avanzar);
  }
  boton.textContent = "Pausar";
  cuadro = requestAnimationFrame(avanzar);
});
barra.addEventListener("input", () => {
  primeraVez = false;
  mostrar(Number(barra.value));
  parar();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) parar();
});
window.addEventListener("resize", () => mostrar(instante));
reducir.addEventListener("change", () => { parar(); mostrar(instante); });
mostrar(1100);
