// Las posiciones se emparejan al exportar. El navegador sólo mezcla dos formas a la vez.
const vertice = `#version 300 es
precision highp float;
in vec4 a, b;
uniform float avance, apertura, iris, iman, pixel, esOjo, esCalle, esLente;
uniform vec2 aspecto, giro;
out float luz, alfa;
float ruido(float i) { return fract(sin(i * 127.1) * 43758.5453); }
vec4 preparar(vec4 v) {
  v /= 20000.;
  if (v.w > 1.01) {
    // Acercamiento al vidrio de la V5 mientras está separado de la patilla.
    vec3 centro = vec3(-.168, -.054, .67);
    vec2 d = (v.xy - vec2(-.141, -.106)) * vec2(1.23, 1.);
    float radio = length(d);
    v.xyz += iman * (vec3(-.41, -.31, .2) + (v.xyz - centro) * 1.55);
    v.w = radio < .026 ? .012 : (radio < .036 && v.z > .73 ? 1. : .27);
  }
  return v;
}
void main() {
  float i = float(gl_VertexID);
  float r = ruido(i + 1.1);
  vec4 origen = preparar(a);
  vec4 destino = preparar(b);
  float tiempo = clamp(.08 + .06 * origen.x + .04 * r, 0., .19);
  float t = smoothstep(tiempo, tiempo + .81, avance);
  float ola = sin(t * 3.14159265);
  vec4 p = mix(origen, destino, t);
  p.xy += .022 * ola * vec2(sin(6. * p.y + 4. * t + r), cos(5. * p.x + 3. * t));
  float ojo = esOjo * (1. - t);
  float polvo = pow(ruido(i + 2.4), 6.) * ojo;
  p.x += polvo * (r - .5) * 1.8;
  p.y += polvo * (ruido(i + 8.) - .5) * .55;
  p.y *= mix(1., .035 + .965 * apertura, ojo);
  // El centro se abre antes de que se disperse el borde exterior.
  p.xy *= 1. + iris * ojo * (1.7 - smoothstep(.04, .52, length(p.xy)) * 1.4);
  p.xy += giro * p.z;
  float borde = max(abs(p.x), abs(p.y) / .64);
  float atenuacion = mix(1., 1. - smoothstep(.69, 1., borde), esCalle);
  gl_Position = vec4(p.xy * aspecto, 0., 1.);
  luz = smoothstep(.84, .99, p.w);
  gl_PointSize = pixel * (.73 + 1.05 * r + .24 * p.z) * (1. + .5 * luz);
  alfa = atenuacion * (.32 + .62 * r) * p.w * (1. - polvo * .76);
  if (esLente > .5 && p.w < .3) alfa *= .82;
}`;

const fragmento = `#version 300 es
precision highp float;
in float luz, alfa;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5);
  float nucleo = 1. - smoothstep(.15, .46 - .14 * luz, d);
  float halo = .17 * luz * (1. - smoothstep(.21, .5, d));
  color = vec4(mix(vec3(.561,.698,1.), vec3(.957,.965,.98), luz), alfa * (nucleo + halo));
}`;

export function crearNube(lienzo, movil) {
  const gl = lienzo.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  if (!gl) throw Error("WebGL 2 no disponible");
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vertice], [gl.FRAGMENT_SHADER, fragmento]]) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, codigo);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(programa, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(programa));
  gl.useProgram(programa);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const cantidad = movil ? 24000 : 50000;
  const datos = new Map();
  const pendientes = new Map();
  const uniformes = {};
  for (const clave of ["avance", "apertura", "iris", "iman", "pixel", "esOjo", "esCalle", "esLente", "aspecto", "giro"]) {
    uniformes[clave] = gl.getUniformLocation(programa, clave);
  }
  function cargar(nombre) {
    if (pendientes.has(nombre)) return pendientes.get(nombre);
    const url = new URL(`assets/portada/puntos-${nombre}${movil ? "-movil" : ""}.bin`, import.meta.url);
    const carga = fetch(url).then(async respuesta => {
      if (!respuesta.ok) throw Error(nombre);
      const bytes = await respuesta.arrayBuffer();
      if (bytes.byteLength !== cantidad * 8) throw Error("Forma incompleta");
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
      datos.set(nombre, buffer);
    });
    pendientes.set(nombre, carga);
    return carga;
  }

  function atributo(clave, nombre) {
    const indice = gl.getAttribLocation(programa, clave);
    gl.bindBuffer(gl.ARRAY_BUFFER, datos.get(nombre));
    gl.enableVertexAttribArray(indice);
    gl.vertexAttribPointer(indice, 4, gl.SHORT, false, 0, 0);
  }

  let densidad = Math.min(devicePixelRatio, movil ? 1.5 : 2);
  let anterior = 0, lentos = 0;
  function pintar({ desde, hasta, avance, apertura, iris, iman, giro }) {
    if (!datos.has(desde) || !datos.has(hasta)) return false;
    const ahora = performance.now();
    const lapso = ahora - anterior;
    anterior = ahora;
    if (lapso > 34 && lapso < 120) lentos++;
    else lentos = Math.max(0, lentos - 1);
    if (lentos >= 8 && densidad > 1) {
      densidad = Math.max(1, densidad * .8);
      lentos = 0;
    }
    const ancho = Math.round(lienzo.clientWidth * densidad);
    const alto = Math.round(lienzo.clientHeight * densidad);
    if (!ancho || !alto) return false;
    if (lienzo.width !== ancho || lienzo.height !== alto) {
      lienzo.width = ancho;
      lienzo.height = alto;
      gl.viewport(0, 0, ancho, alto);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    atributo("a", desde);
    atributo("b", hasta);
    const esOjo = Number(desde === "ojo");
    const esCalle = Number(desde === "calle") * (1 - avance) + Number(hasta === "calle") * avance;
    const esLente = Number(desde === "quarks" || hasta === "quarks");
    const escala = Math.min(ancho * .46, alto * (.61 + .12 * esOjo * (1 - avance)));
    const pixel = Math.max(1.18, escala / (movil ? 111 : 176));
    for (const [nombre, valor] of Object.entries({ avance, apertura, iris, iman, esOjo, esCalle, esLente, pixel })) {
      gl.uniform1f(uniformes[nombre], valor);
    }
    gl.uniform2f(uniformes.aspecto, 2 * escala / ancho, 2 * escala / alto);
    gl.uniform2fv(uniformes.giro, giro);
    gl.drawArrays(gl.POINTS, 0, cantidad);
    return true;
  }
  return { cargar, pintar };
}
