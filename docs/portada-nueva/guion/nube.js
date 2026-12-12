// Una sola geometría. Las dos posiciones de cada punto ya vienen orientadas en el taller.
function crearNube(lienzo) {
  const gl = lienzo.getContext("webgl2", { alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const programa = gl.createProgram();
  function compilar(tipo, codigo) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, codigo);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(programa, shader);
  }

  compilar(gl.VERTEX_SHADER, `#version 300 es
    precision highp float;
    in vec4 origen, destino;
    uniform float avance, iman, ojo, apertura, iris, tamano, escala;
    uniform vec2 aspecto, giro;
    out float intensidad, luz;
    float azar(float v) { return fract(sin(v * 127.1) * 43758.5453); }
    void main() {
      float id = float(gl_VertexID);
      float r = azar(id + 1.1);
      float s = azar(id + 2.4);
      vec4 a = origen / 20000.;
      vec4 b = destino / 20000.;
      float retraso = clamp(.12 + .09 * a.x + .08 * r, 0., .3);
      float t = smoothstep(retraso, retraso + .7, avance);
      vec4 punto = mix(a, b, t);
      float onda = sin(t * 3.14159265);
      punto.xyz += onda * vec3(.17 * sin(5. * a.y + 4. * t + s),
                                .18 * cos(4. * b.x + 6. * t + r), .39 * (s - .5));
      if (b.w > .99) punto.xyz += iman * vec3(-.41, -.31, .20);
      if (ojo > 0.) {
        // Parte del trazo se dispersa hacia las dos comisuras.
        float polvo = pow(s, 6.);
        punto.x += ojo * polvo * (r - .5) * 1.8;
        punto.y += ojo * polvo * (azar(id + 8.) - .5) * .55;
        punto.y *= mix(1., .035 + .965 * apertura, ojo);
        punto.xy *= 1. + iris * 3.9;
        punto.w *= 1. - polvo * .76;
      }
      punto.xy += giro * punto.z;
      gl_Position = vec4(punto.xy * aspecto * escala, 0., 1.);
      gl_PointSize = tamano * (.67 + 1.25 * r + .28 * punto.z);
      luz = smoothstep(.84, .99, punto.w);
      intensidad = (.27 + .68 * r) * punto.w * (1. - .68 * onda);
    }`);
  compilar(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in float intensidad, luz;
    out vec4 color;
    void main() {
      float radio = length(gl_PointCoord - .5);
      float alfa = (1. - smoothstep(.16, .5, radio)) * intensidad;
      color = vec4(mix(vec3(.561,.698,1.), vec3(.957,.965,.98), luz), alfa);
    }`);
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(programa));
  gl.useProgram(programa);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const ubicacion = nombre => gl.getUniformLocation(programa, nombre);
  const buffers = {};
  for (const [nombre, cadena] of Object.entries(escena.formas)) {
    const datos = Uint8Array.from(atob(cadena), c => c.charCodeAt(0));
    buffers[nombre] = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[nombre]);
    gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
  }
  function asignar(atributo, nombre) {
    const indice = gl.getAttribLocation(programa, atributo);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[nombre]);
    gl.enableVertexAttribArray(indice);
    gl.vertexAttribPointer(indice, 4, gl.SHORT, false, 0, 0);
  }
  return function pintar({ desde, hasta = desde, avance = 0, iman = 0, apertura = 1,
                           iris = 0, giro = [0, 0], muestra = false }) {
    const movil = !muestra && innerWidth <= 760;
    const densidad = Math.min(devicePixelRatio, movil ? 1.5 : 2);
    const ancho = Math.round(lienzo.clientWidth * densidad);
    const alto = Math.round(lienzo.clientHeight * densidad);
    if (lienzo.width !== ancho || lienzo.height !== alto) {
      lienzo.width = ancho;
      lienzo.height = alto;
      gl.viewport(0, 0, ancho, alto);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    asignar("origen", desde);
    asignar("destino", hasta);
    const ojo = desde === "ojo" ? 1 - avance : 0;
    const escala = Math.min(ancho * .46, alto * (ojo ? .73 : .61));
    const tamano = Math.max(1.25, escala / (movil ? 108 : 168));
    const valores = { avance, iman, ojo, apertura, iris, tamano, escala };
    for (const [nombre, valor] of Object.entries(valores)) gl.uniform1f(ubicacion(nombre), valor);
    gl.uniform2f(ubicacion("aspecto"), 2 / ancho, 2 / alto);
    gl.uniform2fv(ubicacion("giro"), giro);
    gl.drawArrays(gl.POINTS, 0, movil ? 24000 : 50000);
  };
}
