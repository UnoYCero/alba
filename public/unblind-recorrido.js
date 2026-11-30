// UNBLIND · el recorrido. Una calle dibujada en puntos, como la percibirían la cámara y el LiDAR de
// los lentes, que aparece conforme UNBLIND la cuenta. Un solo lienzo fijo; el avance al bajar
// (0 → 1) mueve la cámara por los actos de la página:
//   0 portada        a oscuras; de vez en cuando un pulso recorre la calle y se apaga.
//   1 ¿Qué hay…?     la calle aparece de cerca hacia lejos: la banca, el árbol, gente al fondo.
//   2 ¿Hay algo…?    caminas; el poste se enciende mientras te acercas y lo rodeas.
//   3 ¿Hacia dónde?  giras hacia la puerta del café, que suena desde donde está; lee el letrero.
//   4 ¿Quién llegó?  tres personas y un perro guía vienen hacia ti; reconoce el rostro de Omar.
//   5 la calle real  los puntos se apagan y aparece la foto (eso lo hace unblind.js).
// Todo es ilustración: no son datos de los lentes. Medidas en metros; la cámara mira hacia −z.

import * as THREE from "three";

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, a, b) => limitar((p - a) / (b - a));
const suave = (x) => x * x * (3 - 2 * x);
const mezcla = (a, b, t) => a + (b - a) * t;
const ventana = (p, a, b, borde = 0.015) => Math.min(tramo(p, a, a + borde), 1 - tramo(p, b - borde, b));

// Dónde empieza cada acto en los tiempos de este archivo. La página manda su avance con sus
// propios cortes (montarRecorrido({ cortes })) y aquí se traduce a éstos.
const ACTOS = [0, 0.07, 0.27, 0.48, 0.68, 0.87];
const actoEn = (p) => ACTOS.reduce((n, de, i) => (p >= de ? i : n), 0);
const traductor = (cortes) => {
  if (!cortes || cortes.length !== ACTOS.length) return (x) => x;
  const de = [...cortes, 1], a = [...ACTOS, 1];
  return (x) => { let i = 0; while (i < de.length - 2 && x > de[i + 1]) i++; return mezcla(a[i], a[i + 1], tramo(x, de[i], de[i + 1])); };
};

// ── Lo que hay en la calle ──
const ID = { entorno: 0, banca: 1, arbol: 2, poste: 3, cafe: 4, personas: 5, perro: 6, rostro: 7 };
const BANCA = new THREE.Vector3(3.75, 0.7, -6.2);
const ARBOL = new THREE.Vector3(-3.7, 2.6, -17.5);
const POSTE = new THREE.Vector3(0.55, 0, -12.5);
const PUERTA = new THREE.Vector3(-5.5, 1.15, -28.9);
const LETRERO = new THREE.Vector3(-5.45, 3.65, -28.9);

// El camino de la cámara: [avance, x, y, z, mira x, mira y, mira z]
const CAMINO = [
  [0.00, 0, 1.6, 3.0, 0, 1.45, -30],
  [0.07, 0, 1.6, 3.0, 0, 1.45, -30],
  [0.27, 0.15, 1.6, 1.6, 0.25, 1.4, -30],
  [0.41, 0.15, 1.6, -10.9, 0.45, 1.3, -30],
  [0.445, 0.15, 1.6, -10.9, 0.5, 1.25, -30],
  [0.49, -1.25, 1.6, -13.8, -1.0, 1.4, -40],
  [0.545, -1.6, 1.6, -20.8, -2.6, 1.4, -40],
  [0.59, -1.9, 1.6, -23.4, -5.5, 1.3, -28.9],
  [0.68, -2.15, 1.6, -24.4, -5.5, 1.3, -28.9],
  [0.73, -2.4, 1.6, -25.0, 2.0, 1.35, -34.2],
  [1.00, -2.4, 1.6, -25.4, 2.0, 1.35, -34.2],
];
// Las tres personas y el perro guía caminan hacia ti durante todo el recorrido
const grupoEn = (p) => new THREE.Vector3(0.2, 0, mezcla(-47, -30.5, suave(tramo(p, 0.07, 0.86))));
const PERSONAS = [ // respecto al centro del grupo; Omar va al centro
  { x: -0.75, z: 0.1, alto: 1.74, ancho: 1 },
  { x: 0, z: 0, alto: 1.7, ancho: 1.12, omar: true },
  { x: 0.8, z: -0.05, alto: 1.78, ancho: 0.95 },
];
const PERRO = { x: 0.42, z: 0.5 };

// ── Nubes de puntos ──
function azar(semilla) {
  let s = semilla >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
class Nube {
  constructor(semilla) { this.p = []; this.id = []; this.r = azar(semilla); }
  punto(x, y, z, id) { this.p.push(x, y, z); this.id.push(id); }
  // Un rectángulo: origen + a·u + b·v; «quitar(a, b)» deja huecos (ventanas, puertas)
  plano(n, o, u, v, id, quitar) {
    for (let i = 0; i < n; i++) {
      const a = this.r(), b = this.r();
      if (quitar?.(a, b)) continue;
      this.punto(o[0] + a * u[0] + b * v[0], o[1] + a * u[1] + b * v[1], o[2] + a * u[2] + b * v[2], id);
    }
  }
  caja(n, c, t, id) {
    const [w, h, d] = t, caras = [[w, h], [w, h], [w, d], [w, d], [h, d], [h, d]];
    const total = caras.reduce((s, [a, b]) => s + a * b, 0);
    caras.forEach(([a, b], i) => {
      const m = Math.round((n * a * b) / total);
      for (let k = 0; k < m; k++) {
        const u = (this.r() - 0.5), v = (this.r() - 0.5), s = i % 2 ? 0.5 : -0.5;
        const q = i < 2 ? [u * w, v * h, s * d] : i < 4 ? [u * w, s * h, v * d] : [s * w, u * h, v * d];
        this.punto(c[0] + q[0], c[1] + q[1], c[2] + q[2], id);
      }
    });
  }
  cilindro(n, base, r, h, id, eje = "y") {
    for (let i = 0; i < n; i++) {
      const t = this.r() * Math.PI * 2, y = this.r() * h;
      const a = Math.cos(t) * r, b = Math.sin(t) * r;
      if (eje === "y") this.punto(base[0] + a, base[1] + y, base[2] + b, id);
      else if (eje === "x") this.punto(base[0] + y, base[1] + a, base[2] + b, id);
      else this.punto(base[0] + a, base[1] + b, base[2] + y, id);
    }
  }
  elipsoide(n, c, rx, ry, rz, id, ruido = 0) {
    for (let i = 0; i < n; i++) {
      const u = this.r() * 2 - 1, t = this.r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const k = 1 + (this.r() - 0.5) * ruido;
      this.punto(c[0] + s * Math.cos(t) * rx * k, c[1] + u * ry * k, c[2] + s * Math.sin(t) * rz * k, id);
    }
  }
  linea(n, a, b, id, grueso = 0.015) {
    for (let i = 0; i < n; i++) {
      const t = this.r(), j = () => (this.r() - 0.5) * grueso;
      this.punto(mezcla(a[0], b[0], t) + j(), mezcla(a[1], b[1], t) + j(), mezcla(a[2], b[2], t) + j(), id);
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("aId", new THREE.Float32BufferAttribute(this.id, 1));
    const semilla = new Float32Array(this.id.length);
    for (let i = 0; i < semilla.length; i++) semilla[i] = this.r();
    g.setAttribute("aSemilla", new THREE.BufferAttribute(semilla, 1));
    return g;
  }
}

// Las letras del letrero, en puntos: se dibujan en un lienzo y se toman sus píxeles
function letras(nube, texto, centro, ancho, alto, id) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 72;
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.font = "600 62px 'Hanken Grotesk', system-ui, sans-serif";
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(texto, 128, 38);
  const d = x.getImageData(0, 0, 256, 72).data;
  for (let j = 0; j < 72; j += 1) for (let i = 0; i < 256; i += 1) {
    if (d[(j * 256 + i) * 4 + 3] < 128 || nube.r() > 0.5) continue;
    // La fachada izquierda mira hacia +x: de izquierda a derecha, z baja
    nube.punto(centro[0], centro[1] + (0.5 - j / 72) * alto, centro[2] + (0.5 - i / 256) * ancho, id);
  }
}

function calle() {
  const n = new Nube(7);
  // El piso: adoquines (los puntos se juntan en las juntas, cada 60 cm)
  for (let i = 0; i < 26000; i++) {
    let x = mezcla(-5.5, 5.5, n.r()), z = mezcla(-76, 7, n.r());
    if (n.r() < 0.45) { if (n.r() < 0.5) x = Math.round(x / 0.6) * 0.6 + (n.r() - 0.5) * 0.03; else z = Math.round(z / 0.6) * 0.6 + (n.r() - 0.5) * 0.03; }
    n.punto(x, 0, z, ID.entorno);
  }
  // Las fachadas: tramos de edificios de distinta altura, con ventanas y accesos
  const fachada = (lado, z0, z1, alto, opciones = {}) => {
    const x = lado * 5.5, largo = z0 - z1;
    const huecos = [];
    for (let y = 3.4; y + 1.6 < alto - 0.6; y += 3.1) for (let zz = z0 - 1.3; zz - 1.1 > z1; zz -= 2.6) huecos.push([zz - 0.6, zz + 0.6, y, y + 1.6]);
    (opciones.accesos || [[z0 - largo * 0.5 - 1, z0 - largo * 0.5 + 1]]).forEach(([a, b]) => huecos.push([a, b, 0, 2.6]));
    (opciones.vidrios || []).forEach((h) => huecos.push(h));
    const fuera = (a, b) => { const z = mezcla(z0, z1, a), y = b * alto; return huecos.some(([za, zb, ya, yb]) => z > za && z < zb && y > ya && y < yb); };
    n.plano(Math.round(largo * alto * 9), [x, 0, z0], [0, 0, -largo], [0, alto, 0], opciones.id ?? ID.entorno, fuera);
    // Las cornisas: una línea más densa arriba y otra sobre la planta baja
    n.linea(Math.round(largo * 30), [x, alto, z0], [x, alto, z1], ID.entorno, 0.05);
    n.linea(Math.round(largo * 18), [x, 3.0, z0], [x, 3.0, z1], ID.entorno, 0.05);
    // Las ventanas, hundidas: unos pocos puntos al fondo de cada hueco
    huecos.forEach(([za, zb, ya, yb]) => n.plano(Math.round((zb - za) * (yb - ya) * 2), [x + lado * 0.3, ya, zb], [0, 0, za - zb], [0, yb - ya, 0], ID.entorno));
  };
  for (const lado of [-1, 1]) {
    let z = 7, k = lado < 0 ? 0 : 3;
    while (z > -76) {
      const largo = [9, 12, 8, 11, 10, 13][k % 6], alto = [11, 14, 9.5, 15, 12, 10][(k * 5 + 2) % 6];
      let z1 = z - largo;
      if (lado < 0 && z > -26.4 && z1 < -26.4) z1 = -26.4; // el café empieza en su propio tramo
      if (lado < 0 && z === -26.4) {
        z1 = -31.6;
        fachada(lado, z, z1, 10.5, {
          accesos: [[-29.5, -28.3]],
          vidrios: [[-28.1, -26.8, 0.8, 2.3], [-31.2, -29.7, 0.8, 2.3]],
        });
      } else fachada(lado, z, z1, alto);
      z = z1; k++;
    }
  }
  // Al fondo, el edificio que cierra la calle
  n.plano(9000, [-14, 0, -78], [28, 0, 0], [0, 19, 0], ID.entorno, (a, b) => (a * 28) % 3.2 > 1.9 && b > 0.18 && (b * 19) % 3.4 > 1.6);
  // Faroles a los lados
  [[4.75, -0.5], [-4.75, -14], [4.75, -27], [-4.75, -41], [4.75, -54], [-4.75, -67]].forEach(([x, z]) => {
    n.cilindro(160, [x, 0, z], 0.07, 4.6, ID.entorno);
    n.linea(40, [x, 4.6, z], [x - Math.sign(x) * 0.7, 4.75, z], ID.entorno, 0.03);
    n.elipsoide(60, [x - Math.sign(x) * 0.75, 4.6, z], 0.18, 0.12, 0.18, ID.entorno);
  });

  // La banca (a la derecha): asiento, respaldo y patas
  n.caja(700, [BANCA.x, 0.45, BANCA.z], [0.45, 0.05, 1.8], ID.banca);
  n.caja(420, [BANCA.x + 0.2, 0.72, BANCA.z], [0.05, 0.42, 1.8], ID.banca);
  [-0.75, 0.75].forEach((dz) => n.caja(120, [BANCA.x, 0.22, BANCA.z + dz], [0.4, 0.44, 0.06], ID.banca));
  // El árbol (a la izquierda): jardinera, tronco y copa
  n.cilindro(420, [ARBOL.x, 0, ARBOL.z], 0.75, 0.5, ID.arbol);
  n.elipsoide(160, [ARBOL.x, 0.5, ARBOL.z], 0.75, 0.01, 0.75, ID.arbol);
  n.cilindro(260, [ARBOL.x, 0.5, ARBOL.z], 0.13, 2.4, ID.arbol);
  n.elipsoide(2400, [ARBOL.x, 3.5, ARBOL.z], 1.5, 1.2, 1.5, ID.arbol, 0.35);
  // El poste (en tu camino), con su letrero arriba
  n.cilindro(520, [POSTE.x, 0, POSTE.z], 0.08, 3.0, ID.poste);
  n.caja(360, [POSTE.x, 2.6, POSTE.z + 0.1], [0.5, 0.62, 0.03], ID.poste);
  // El café: el marco de la puerta, el toldo, el letrero, una mesa y dos sillas afuera
  n.linea(140, [-5.5, 0, -28.3], [-5.5, 2.6, -28.3], ID.cafe, 0.04);
  n.linea(140, [-5.5, 0, -29.5], [-5.5, 2.6, -29.5], ID.cafe, 0.04);
  n.linea(80, [-5.5, 2.6, -28.3], [-5.5, 2.6, -29.5], ID.cafe, 0.04);
  n.plano(900, [-5.5, 2.95, -26.6], [1.15, -0.4, 0], [0, 0, -4.8], ID.cafe);
  n.linea(220, [-4.35, 2.55, -26.6], [-4.35, 2.55, -31.4], ID.cafe, 0.03);
  letras(n, "CAFÉ", [LETRERO.x, LETRERO.y, LETRERO.z], 2.2, 0.62, ID.cafe);
  n.cilindro(90, [-4.3, 0, -25.4], 0.03, 0.74, ID.cafe);
  n.elipsoide(220, [-4.3, 0.75, -25.4], 0.36, 0.015, 0.36, ID.cafe);
  [[-4.3, -24.85], [-4.3, -25.95]].forEach(([x, z]) => { n.caja(110, [x, 0.46, z], [0.38, 0.04, 0.38], ID.cafe); n.caja(90, [x, 0.7, z + (z < -25.4 ? -0.18 : 0.18)], [0.38, 0.45, 0.03], ID.cafe); });
  return n.geometria();
}

// Una persona en puntos, de pie y a medio paso, mirando hacia +z (hacia ti). Los pies en y = 0.
function persona(semilla, alto, ancho, idCara) {
  const n = new Nube(semilla), id = ID.personas, h = alto / 1.72, w = ancho;
  n.elipsoide(220, [0, 1.6 * h, 0], 0.1, 0.12, 0.11, idCara ?? id);
  n.cilindro(30, [0, 1.43 * h, 0], 0.05, 0.08, id);
  n.elipsoide(520, [0, 1.17 * h, 0], 0.2 * w, 0.27 * h, 0.12, id);
  n.elipsoide(220, [0, 0.9 * h, 0], 0.17 * w, 0.1, 0.11, id);
  [-1, 1].forEach((s) => {
    n.linea(110, [s * 0.22 * w, 1.37 * h, 0], [s * 0.27 * w, 0.82 * h, s * 0.05], id, 0.09);
    // Las piernas, una adelante y otra atrás
    n.linea(170, [s * 0.09, 0.88 * h, 0], [s * 0.1, 0.05, s * 0.16], id, 0.12);
    n.elipsoide(30, [s * 0.1, 0.04, s * 0.16 + 0.05], 0.05, 0.03, 0.12, id);
  });
  return n.geometria();
}
// El perro guía, con su arnés y el asa que sube hasta la mano de Omar
function perro() {
  const n = new Nube(31), id = ID.perro;
  n.elipsoide(520, [0, 0.55, 0], 0.17, 0.18, 0.42, id, 0.15);
  n.elipsoide(220, [0, 0.74, 0.47], 0.12, 0.13, 0.14, id, 0.1);
  n.elipsoide(60, [0, 0.69, 0.62], 0.06, 0.05, 0.08, id);
  [[0.1, 0.28], [-0.1, 0.28], [0.1, -0.3], [-0.1, -0.3]].forEach(([x, z]) => n.linea(70, [x, 0.5, z], [x, 0, z + 0.04], id, 0.06));
  n.linea(60, [0, 0.62, -0.4], [0, 0.42, -0.65], id, 0.05);
  n.linea(70, [0, 0.72, 0.1], [-0.05, 1.05, 0.05], id, 0.02);
  n.linea(50, [-0.05, 1.05, 0.05], [-0.42, 0.95, -0.4], id, 0.02);
  return n.geometria();
}

// ── El material: cada punto es un disco suave; cerca, más grande. Lo que UNBLIND reconoce se
// enciende (uHi por objeto). uScan es el frente de la onda que va descubriendo la calle desde los
// lentes; uPulso, un anillo que pasa y se apaga (el sonar de la portada, el LiDAR del acto 2). ──
function material(pixeles) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOrigen: { value: new THREE.Vector3() },
      uScan: { value: 0 },
      uPulso: { value: 0 },
      uPulsoFuerza: { value: 0 },
      uHi: { value: new Float32Array(8) },
      uFade: { value: 1 },
      uTam: { value: pixeles },
      uTiempo: { value: 0 },
    },
    vertexShader: /* glsl */`
      uniform vec3 uOrigen; uniform float uScan, uPulso, uPulsoFuerza, uFade, uTam, uTiempo;
      uniform float uHi[8];
      attribute float aId; attribute float aSemilla;
      varying float vAlfa; varying float vLuz;
      void main() {
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * mundo;
        gl_Position = projectionMatrix * mv;
        float lejos = -mv.z;
        float d = distance(mundo.xyz, uOrigen);
        float visto = 1.0 - smoothstep(uScan - 3.0, uScan, d);
        float frente = exp(-pow((d - uScan) / 0.9, 2.0)) * step(0.5, uScan) * step(uScan, 150.0);
        // El anillo deja una estela que se apaga detrás de él: alcanza a verse la calle un instante
        float anillo = (exp(-pow((d - uPulso) / 1.1, 2.0)) + 0.4 * smoothstep(uPulso - 9.0, uPulso, d) * step(d, uPulso)) * uPulsoFuerza;
        float hi = uHi[int(aId + 0.5)];
        float titila = 0.85 + 0.15 * sin(uTiempo * 2.0 + aSemilla * 40.0);
        float cerca = smoothstep(0.6, 1.6, lejos) * (1.0 - smoothstep(30.0, 80.0, lejos) * 0.6);
        vAlfa = uFade * cerca * (visto * (0.46 + 0.54 * hi) * titila + frente * 0.9 + anillo * 0.95);
        vLuz = clamp(hi + frente + anillo * 0.6, 0.0, 1.0);
        gl_PointSize = uTam * (1.0 + hi * 0.6) * clamp(5.0 / lejos, 0.55, 1.9);
      }`,
    fragmentShader: /* glsl */`
      varying float vAlfa; varying float vLuz;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = dot(c, c);
        if (r > 0.25) discard;
        float borde = smoothstep(0.25, 0.04, r);
        vec3 base = vec3(0.56, 0.70, 1.0);
        vec3 color = mix(base, vec3(0.96, 0.97, 1.0), vLuz);
        gl_FragColor = vec4(color * vAlfa * borde, vAlfa * borde);
      }`,
  });
}

export function montarRecorrido({ lienzo, marcas, lectura, EN = false, reducir = false, cortes }) {
  const interno = traductor(cortes);
  const t = (es, en) => (EN ? en : es);
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
  const mat = material(2.2);
  escena.add(new THREE.Points(calle(), mat));

  // Las personas y el perro son nubes aparte: se mueven
  const grupo = new THREE.Group();
  escena.add(grupo);
  const cuerpos = PERSONAS.map((d, i) => {
    const o = new THREE.Points(persona(11 + i, d.alto, d.ancho, d.omar ? ID.rostro : undefined), mat);
    o.position.set(d.x, 0, d.z);
    grupo.add(o);
    return o;
  });
  const can = new THREE.Points(perro(), mat);
  can.position.set(PERRO.x, 0, PERRO.z);
  grupo.add(can);

  // ── Las marcas sobre la escena: nombres, ondas de sonido y el recuadro del rostro ──
  const omar = () => grupo.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  const MARCAS = [
    { tipo: "etiqueta", texto: t("Banca", "Bench"), ancla: () => BANCA.clone().setY(1.05), de: 0.13, a: 0.27 },
    { tipo: "etiqueta", texto: t("Árbol", "Tree"), ancla: () => ARBOL.clone().setY(2.0), de: 0.145, a: 0.27 },
    { tipo: "etiqueta", texto: t("Personas", "People"), ancla: () => grupo.position.clone().setY(2.05), de: 0.16, a: 0.27 },
    { tipo: "onda", ancla: () => POSTE.clone().setY(1.6), de: 0.31, a: 0.47 },
    { tipo: "etiqueta", texto: () => `${t("Poste", "Post")} · ${metros(POSTE.clone().setY(1.6))}`, ancla: () => POSTE.clone().setX(POSTE.x - 0.55).setY(2.05), de: 0.31, a: 0.47 },
    { tipo: "onda", ancla: () => PUERTA.clone(), de: 0.53, a: 0.68 },
    { tipo: "etiqueta", texto: t("Puerta", "Door"), ancla: () => PUERTA.clone().setY(2.85), de: 0.53, a: 0.68 },
    { tipo: "rostro", ancla: omar, de: 0.765, a: 0.87 },
    { tipo: "etiqueta", texto: t("Omar · rostro registrado", "Omar · registered face"), ancla: () => omar().setY(2.05), de: 0.775, a: 0.87 },
    { tipo: "etiqueta", texto: t("Perro guía", "Guide dog"), ancla: () => can.getWorldPosition(new THREE.Vector3()).setY(1.15), de: 0.79, a: 0.87 },
  ].map((m) => {
    const el = document.createElement("span");
    el.className = `ub-r-marca ub-r-${m.tipo}`;
    marcas.append(el);
    return { ...m, el };
  });

  // Lo que dice la lectura de arriba en cada acto: qué es, a cuántos metros y de qué lado
  const LECTURA = [
    null,
    { nombre: t("Banca", "Bench"), donde: () => BANCA },
    { nombre: t("Poste", "Post"), donde: () => POSTE.clone().setY(1.6) },
    { nombre: t("Puerta", "Door"), donde: () => PUERTA },
    { nombre: "Omar", donde: omar },
    null,
  ];
  const v = new THREE.Vector3(), adelante = new THREE.Vector3();
  const metros = (punto) => `${camara.position.distanceTo(punto).toFixed(1)} m`;
  const lado = (punto) => {
    camara.getWorldDirection(adelante);
    v.copy(punto).sub(camara.position);
    const ang = Math.atan2(adelante.x * v.z - adelante.z * v.x, adelante.x * v.x + adelante.z * v.z) * 180 / Math.PI;
    return Math.abs(ang) < 12 ? t("al frente", "ahead") : ang > 0 ? t("a tu derecha", "to your right") : t("a tu izquierda", "to your left");
  };

  // ── Tamaño: la escena llena la pantalla; en computadora el punto de fuga se corre a la derecha
  // (el texto va a la izquierda) y en celular, hacia arriba (el texto va abajo) ──
  let ancho = 1, alto = 1, celular = false;
  const medir = () => {
    const r = lienzo.parentElement.getBoundingClientRect();
    ancho = Math.max(1, Math.round(r.width)); alto = Math.max(1, Math.round(r.height));
    celular = ancho < 761;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, celular ? 1.75 : 2));
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.fov = celular ? Math.min(92, 2 * Math.atan(Math.tan((74 * Math.PI) / 360) / camara.aspect) * 180 / Math.PI) : 58;
    const dx = celular ? 0 : -0.14 * ancho, dy = celular ? 0.1 * alto : 0;
    camara.setViewOffset(ancho, alto, dx, dy, ancho, alto);
    camara.updateProjectionMatrix();
    mat.uniforms.uTam.value = (celular ? 2.4 : 2.2) * renderer.getPixelRatio() * (alto / 900) ** 0.35;
  };
  medir();
  new ResizeObserver(() => { medir(); pintar(); }).observe(lienzo.parentElement);

  // ── El avance ──
  let p = 0, tiempo = 0;
  const pose = (q) => {
    let i = 0;
    while (i < CAMINO.length - 2 && q > CAMINO[i + 1][0]) i++;
    const a = CAMINO[i], b = CAMINO[i + 1], k = suave(tramo(q, a[0], b[0]));
    const x = mezcla(a[1], b[1], k), z = mezcla(a[3], b[3], k);
    // Al caminar, la cabeza sube y baja un poco con cada paso
    const paso = 0.018 * Math.sin(z * 3.3) * (Math.abs(a[3] - b[3]) > 1 ? 1 : 0);
    camara.position.set(x, mezcla(a[2], b[2], k) + paso, z);
    camara.lookAt(mezcla(a[4], b[4], k), mezcla(a[5], b[5], k), mezcla(a[6], b[6], k));
  };

  function pintar() {
    // Con «menos movimiento», la cámara salta de un acto a otro en lugar de recorrer el camino
    const q = reducir ? [0.0, 0.26, 0.445, 0.67, 0.86, 0.86][actoEn(p)] : p;
    pose(q);
    grupo.position.copy(grupoEn(reducir ? q : p));
    // Al caminar, el grupo se mece apenas
    cuerpos.forEach((c, i) => { c.position.y = reducir ? 0 : 0.015 * Math.sin(tiempo * 5.5 + i * 2); });

    const u = mat.uniforms;
    u.uTiempo.value = tiempo;
    u.uOrigen.value.copy(camara.position);
    // La calle aparece de cerca hacia lejos al empezar el acto 1 y se apaga si regresas a la portada
    u.uScan.value = reducir ? (p < ACTOS[1] ? 0 : 200) : p < ACTOS[1] ? 0 : p < 0.19 ? mezcla(0, 95, suave(tramo(p, 0.075, 0.18))) : 200;
    // El pulso: en la portada, un anillo lento cada 3.6 s; en el acto 2, el LiDAR, corto y seguido
    if (!reducir && p < 0.09) {
      const f = (tiempo / 3.6) % 1;
      u.uPulso.value = f * 34; u.uPulsoFuerza.value = (1 - f) * (1 - tramo(p, 0.05, 0.09));
    } else if (!reducir && p > 0.29 && p < 0.47) {
      const f = (tiempo / 0.95) % 1;
      u.uPulso.value = f * 7; u.uPulsoFuerza.value = (1 - f) * 0.8;
    } else u.uPulsoFuerza.value = 0;
    const hi = u.uHi.value;
    hi[ID.banca] = ventana(p, 0.13, 0.27, 0.02);
    hi[ID.arbol] = ventana(p, 0.145, 0.27, 0.02);
    hi[ID.poste] = ventana(p, 0.28, 0.48, 0.02) * (0.35 + 0.65 * limitar(1 - (camara.position.distanceTo(POSTE) - 1.5) / 9));
    hi[ID.cafe] = ventana(p, 0.53, 0.69, 0.02);
    hi[ID.personas] = Math.max(0.4 * ventana(p, 0.16, 0.27, 0.02), ventana(p, 0.69, 0.88, 0.02) * 0.6);
    hi[ID.perro] = ventana(p, 0.69, 0.88, 0.02) * (0.4 + 0.6 * tramo(p, 0.78, 0.8));
    hi[ID.rostro] = Math.max(hi[ID.personas], ventana(p, 0.76, 0.88, 0.02));
    // Antes de la foto real, los puntos se apagan
    u.uFade.value = 1 - suave(tramo(p, 0.87, 0.9));

    renderer.render(escena, camara);

    // Las marcas, en su lugar sobre la pantalla
    for (const m of MARCAS) {
      const fuerza = ventana(p, m.de, m.a, 0.012);
      const ancla = m.ancla();
      v.copy(ancla).applyMatrix4(camara.matrixWorldInverse);
      const delante = v.z < -0.3;
      v.copy(ancla).project(camara);
      const x = (v.x + 1) / 2 * ancho, y = (1 - v.y) / 2 * alto;
      const ver = fuerza > 0 && delante && x > -40 && x < ancho + 40 && y > -40 && y < alto + 40;
      m.el.style.opacity = ver ? fuerza : 0;
      if (!ver) continue;
      if (typeof m.texto === "function") m.el.textContent = m.texto();
      else if (m.texto && m.el.textContent !== m.texto) m.el.textContent = m.texto;
      if (m.tipo === "rostro") {
        // El recuadro mide lo que mide la cabeza en pantalla
        const arriba = ancla.clone().setY(ancla.y + 0.16).project(camara);
        const lado = Math.max(18, Math.abs(arriba.y - v.y) * alto * 0.5 * 2.4);
        m.el.style.width = m.el.style.height = `${lado.toFixed(0)}px`;
      }
      // Las etiquetas quedan arriba de su punto; las ondas y el recuadro, centrados en él
      // Las etiquetas no se salen de la pantalla
      const medio = m.tipo === "etiqueta" ? m.el.offsetWidth / 2 + 8 : 0;
      const cx = medio ? Math.min(ancho - medio, Math.max(medio, x)) : x;
      m.el.style.transform = `translate(${cx.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${m.tipo === "etiqueta" ? "-100%" : "-50%"})`;
    }
    // La lectura de arriba
    const l = LECTURA[actoEn(p)];
    const texto = l && p < 0.87 ? `${l.nombre} · ${metros(l.donde())} · ${lado(l.donde())}` : "";
    if (lectura.textContent !== texto) lectura.textContent = texto;
  }

  // ── El reloj: sólo mientras la sección se ve y algo se mueve (el pulso, el grupo que camina) ──
  let visible = false, cuadro = 0, antes = 0;
  const bucle = (ms) => {
    cuadro = 0;
    if (!visible || document.hidden) return;
    tiempo += Math.min(0.05, Math.max(0, (ms - (antes || ms)) / 1000));
    antes = ms;
    pintar();
    if (!reducir) cuadro = requestAnimationFrame(bucle);
  };
  const encender = () => { if (!cuadro) { antes = 0; cuadro = requestAnimationFrame(bucle); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) encender(); }).observe(lienzo.parentElement);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) encender(); });

  pintar();
  return {
    avanzar(nuevo) { p = interno(limitar(nuevo)); if (visible && (reducir || !cuadro)) pintar(); },
    // Para el audio: dónde está quien escucha y dónde suena cada cosa
    estado() {
      camara.getWorldDirection(adelante);
      return {
        acto: actoEn(p),
        x: camara.position.x, z: camara.position.z,
        giro: Math.atan2(adelante.x, -adelante.z) * 180 / Math.PI,
        poste: POSTE, puerta: PUERTA,
        personas: cuerpos.map((c) => c.getWorldPosition(new THREE.Vector3())),
        perro: can.getWorldPosition(new THREE.Vector3()),
      };
    },
  };
}
