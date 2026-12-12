// Se ejecuta en Chrome durante la preparación del guion, fuera de la portada.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { calle, persona, perro, PERSONAS, PERRO } from "./calle.js";

const total = 50000;
let semilla = 1912;
function azar() {
  semilla = (1664525 * semilla + 1013904223) >>> 0;
  return semilla / 4294967296;
}

async function modelo(ruta) {
  const lector = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await lector.loadAsync(ruta);
  scene.updateMatrixWorld();
  return scene;
}

// Proyección de estudio. Se conserva la profundidad para la inclinación y el paso entre formas.
function orientar(direccion, centro, escala) {
  const camara = new T.OrthographicCamera();
  camara.position.copy(direccion);
  camara.lookAt(0, 0, 0);
  const rotacion = camara.quaternion.clone().invert();
  return p => p.sub(centro).applyQuaternion(rotacion).multiplyScalar(escala);
}

function superficies(modelos, vista, peso) {
  let suma = 0;
  const caras = [];
  for (const objeto of modelos) {
    objeto.traverse(malla => {
      if (!malla.isMesh) return;
      const [densidad, luz] = peso(malla);
      if (!densidad) return;
      const geo = malla.geometry;
      const vertice = i => {
        const indice = geo.index ? geo.index.getX(i) : i;
        const punto = new T.Vector3().fromBufferAttribute(geo.attributes.position, indice);
        return vista(punto.applyMatrix4(malla.matrixWorld));
      };
      const cantidad = geo.index?.count ?? geo.attributes.position.count;
      for (let i = 0; i < cantidad; i += 3) {
        const t = new T.Triangle(vertice(i), vertice(i + 1), vertice(i + 2));
        const area = t.getArea();
        if (!area) continue;
        suma += area * densidad;
        caras.push({ t, suma, luz });
      }
    });
  }
  const salida = [];
  for (let i = 0, j = 0; i < total; i++) {
    const objetivo = (i + azar()) * suma / total;
    while (caras[j].suma < objetivo) j++;
    const { t, luz } = caras[j];
    const a = Math.sqrt(azar()), b = azar();
    const v = t.a.clone().multiplyScalar(1 - a).addScaledVector(t.b, a * (1 - b)).addScaledVector(t.c, a * b);
    salida.push([v.x, v.y, v.z, luz]);
  }
  return salida;
}

function calleOmar() {
  const puntos = [];
  function proyectar(geo, dx, dz, luz) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = -p.getZ(i) - dz;
      if (d < 1.2) continue;
      const x = (p.getX(i) + dx) * 1.55 / d;
      const y = (p.getY(i) - 1.35) * 1.55 / d + 0.16;
      if (Math.abs(x) > 1 || Math.abs(y) > 0.64) continue;
      puntos.push([x, y, 2 / d - 0.4, luz || 0.14 + 0.35 * azar()]);
    }
  }
  proyectar(calle(), 0, 11, 0);
  PERSONAS.forEach((p, i) => proyectar(persona(11 + i, p.alto, p.ancho), p.x, p.z - 3.38, i === 1 ? 1 : 0.73));
  proyectar(perro(), PERRO.x, PERRO.z - 3.38, 1);
  const cantidad = puntos.length;
  for (let i = cantidad; i < total; i++) {
    const [x, y, z, luz] = puntos[Math.floor(azar() * cantidad)];
    puntos.push([x + (azar() - .5) * .009, y + (azar() - .5) * .009, z, luz]);
  }
  return puntos;
}

async function ojo() {
  const imagen = new Image();
  imagen.src = "simbolo.svg";
  await imagen.decode();
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 1800;
  const ctx = lienzo.getContext("2d");
  ctx.drawImage(imagen, 0, 0, 1800, 1800);
  const pixeles = ctx.getImageData(0, 0, 1800, 1800).data;
  const puntos = [];
  while (puntos.length < total) {
    const x = azar() * 1800, y = azar() * 1800;
    const i = 4 * (Math.floor(y) * 1800 + Math.floor(x));
    if (pixeles[i + 3] < 120) continue;
    puntos.push([(x - 900) / 740, (900 - y) / 740, .05 * azar(), pixeles[i] < 200 ? 1 : .38 + .42 * azar()]);
  }
  return puntos;
}

export async function generar(portada = false) {
  const v5 = await modelo("patillas.glb");
  const completo = await modelo("lentes.glb");
  const cocina = await modelo("restaurante.glb");
  const frente = completo.getObjectByName("Frente");
  const vistaLentes = orientar(new T.Vector3(-.78, .34, -.55), new T.Vector3(.062, -.010, -.016), 9.1);
  const vistaCocina = orientar(new T.Vector3(.35, 1, .55), new T.Vector3(0, .5, 0), .083);
  const piezas = [v5, frente];
  if (portada) piezas.push(completo.getObjectByName("Camara"));
  const lentes = superficies(piezas, vistaLentes, m => {
    if (m.name.startsWith("F_mica")) return [.06, .28];
    if (portada) {
      // El cuarto componente identifica el acople y separa el aro de la óptica.
      if (m.parent.name === "Camara") {
        if (/Aro|Canto|Luz/.test(m.name)) return [5, 1.5];
        if (/Vidrio|Diafragma/.test(m.name)) return [.35, 1.06];
        return [1.1, 1.32];
      }
      if (/modulo|portalente|privacidad/.test(m.name)) return [0, 0];
    }
    if (/modulo|portalente|privacidad/.test(m.name)) return [2.7, 1];
    return [1, .65];
  });
  const restaurante = superficies([cocina], vistaCocina, m => {
    if (/suelo|canto-base/.test(m.name)) return [.055, .19];
    if (/pared/.test(m.name)) return [.18, .33];
    return [1, /plancha|preparacion|caja/.test(m.name) ? 1 : .65];
  });
  const rutas = await (await fetch("caminos.json")).json();
  const ruta = rutas.recorridos.find(r => r.id === "fila-y-caja").puntos.map(p => vistaCocina(new T.Vector3(...p)).toArray());
  const formas = { ojo: await ojo(), calle: calleOmar(), lentes, cocina: restaurante };
  for (const [nombre, puntos] of Object.entries(formas)) {
    for (let i = puntos.length - 1; i > 0; --i) {
      const j = Math.floor(azar() * (i + 1));
      [puntos[i], puntos[j]] = [puntos[j], puntos[i]];
    }
    const seleccion = puntos.slice(0, total);
    const limite = Math.max(...seleccion.map(p => Math.max(...p.slice(0, 3).map(Math.abs))));
    if (!Number.isFinite(limite) || limite > 1.6) throw Error(nombre + " fuera de escala: " + limite);
    const bytes = new Int16Array(seleccion.flatMap(p => p.map(n => Math.round(n * 20000))));
    const datos = new Uint8Array(bytes.buffer);
    let texto = "";
    for (let i = 0; i < datos.length; i += 8192) texto += String.fromCharCode(...datos.subarray(i, i + 8192));
    formas[nombre] = btoa(texto);
  }
  return { formas, ruta };
}
