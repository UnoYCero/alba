# Dirección: la portada nueva de albavision.tech

Borrador para el OK de Max, 12-dic-2026. Sale de una entrevista de cinco rondas con Max
(Claude preguntó; Max eligió). **Lo construye Codex** siguiendo la ruta del final. Manda sobre
`DESIGN.md` y `PRODUCT.md` en lo que los contradiga, **sólo para la portada**.

## Lo que decidió Max

| Tema | Decisión |
|---|---|
| Objetivo | **Dar confianza:** Alba como empresa de visión e IA con trayectoria. La portada reparte hacia cada producto |
| Público primero | **Aliados e inversionistas** (jurados, fundaciones, universidades, prensa). Después negocios, personas con discapacidad visual y makers |
| Acción | **Puertas por perfil**, cada una con su mensaje de WhatsApp ya escrito |
| Alba Space | **Marca hermana ACLAI SPACE**: una mención breve con enlace a aclai.space. Alan confirma |
| Protagonistas | **UNBLIND, Quarks y Vision Ops**, con el mismo peso. Lo demás, en «También hacemos» |
| UNBLIND | **Adelanto del recorrido:** la calle en puntos que se vuelve la foto real con Omar |
| Quarks | **El objeto que se arma:** las piezas se juntan con su imán |
| Historia | **Franja compacta:** una frase, tres o cuatro hitos y los logos |
| Tono | **Humano y preciso** |
| Luz | **Evolucionar el amanecer:** un solo amanecer a lo largo de la página, sin cortes |
| Letra | **Hanken Grotesk 300 + itálica** |
| Referencias | **Producto con 3D + lo nuestro** (ver «Referencias») |
| Momento central | **Un solo viaje en 3D:** el ojo se abre y la misma escena pasa por los tres productos |
| Scroll | **Lenis sólo en computadora** |
| Rendimiento | **Texto primero, 3D después.** Lighthouse móvil de 90 o más |
| Transiciones | **El objeto viaja** hacia UNBLIND y Vision Ops (View Transitions) |
| Largo | **6 a 7 pantallas** (hoy son 9) |
| Alcance | **Sólo la portada**, más 3 o 4 líneas de estilo en UNBLIND y Vision Ops para la transición |
| Quarks: dónde vive | **Pendiente.** Mientras tanto, la portada enlaza a la página de Labs de hoy (`/albalabs/`) |
| Idiomas | **El español es la fuente** y el inglés se genera con `scripts/version-en/` |
| Lo que no | **Líneas o cortes** entre secciones, **lo que se ve hecho con IA** (degradados de adorno, cajitas, íconos genéricos, frases de folleto) y **etiquetas o números arriba** de cada sección |

## Por qué se rehace (la portada de hoy)

1. **Funciona** la identidad: el amanecer, Hanken ligera con itálica y el ojo. Hay versión quieta y
   la accesibilidad está cuidada.
2. **Funciona** la evidencia real (la foto con Omar, los hitos, los logos) y la honestidad de las
   etiquetas.
3. **No funciona** el arranque: el titular no dice qué hace Alba ni para quién, y la primera
   pantalla reparte la atención entre tres botones, una foto y dos accesos.
4. **No funciona** el orden: son 9 pantallas parejas. El origen, la misión y quiénes somos ocupan 4
   antes de los productos, la foto de la calle sale 3 veces, la lista mezcla 7 cosas de peso
   distinto, y Alba Space sigue como sección aunque desde el 21-nov es ACLAI SPACE.
5. **No funciona** el movimiento: está repartido en seis efectos sin un momento central, y las
   páginas nuevas de UNBLIND y Quarks ya van un nivel arriba.

## La historia

La persona que llega es alguien que va a decidir si confía en Alba: un jurado, una fundación, un
posible socio o inversionista. En un minuto debe salir sabiendo tres cosas:

1. Alba es una empresa de **visión artificial e IA**.
2. **Empezó acompañando a quien no ve** (UNBLIND). Esa misma mirada hoy hace tres cosas: UNBLIND,
   Quarks y Vision Ops.
3. Tiene **trayectoria y gente detrás**, y sabe **qué puerta tocar**.

El hilo es el eslogan, «Más allá de lo visible». La página empieza de noche, ve como ve una
máquina (puntos, recuadros, medidas) y amanece cuando la persona ya entendió qué hace Alba.

## Las secciones (6 a 7 pantallas)

### 1. La apertura (1 pantalla, noche)

- **Qué ve:** el ojo de Alba sobre la noche y un titular que dice qué hace Alba, con una línea que
  lo aterriza. Abajo, los tres protagonistas como palabras (UNBLIND · Quarks · Vision Ops), que
  llevan a su capítulo.
- **El titular** es decisión de Max y Alan: el de Alan es «La visión que acompaña el trabajo» y
  está en `PRODUCT.md`. Propuesta: conservarlo y que la línea diga lo concreto, por ejemplo:
  «Ingenieros en visión artificial e IA. Empezamos con unos lentes para personas ciegas; hoy
  hacemos UNBLIND, Quarks y Vision Ops». Codex propone dos o tres variantes en el `AVANCE.md`.
- **Qué siente:** que entra a algo serio y propio, no a una plantilla.
- **Movimiento:** el ojo se abre una vez por sesión, en 3 segundos o menos, con «Saltar» (hoy existe
  la «presentación de marca» en `ojo.js` con `sessionStorage`; se puede rehacer). El texto es lo
  primero que se pinta. El 3D aparece después.

### 2. El viaje (unas 3 pantallas de recorrido, un solo lienzo 3D fijo)

Al bajar, la cámara entra por el iris del ojo y la misma escena pasa por los tres productos. Cada
capítulo tiene un texto corto (qué es, en qué estado está) y su enlace.

- **UNBLIND, la calle en puntos.** La calle aparece como la percibe UNBLIND, con una frase dicha
  («Tres personas vienen hacia ti. Al centro, Omar, con su perro guía.»). Los puntos se vuelven la
  foto real (`assets/unblind/calle-real.webp`) y aparece «Esta calle es real». El enlace «Conoce
  UNBLIND» lleva a `/unblind/` y la foto viaja a su página.
  - Material: el enfoque de `unblind-recorrido.js` y de la foto en puntos de `unblind.js`, en
    versión ligera. **No se copia el recorrido entero:** en la portada es un adelanto de unos
    segundos.
- **Quarks, las piezas que se juntan.** Los puntos se reordenan y forman los lentes modulares, y un
  módulo entra en la patilla con su imán: un asentamiento, unos 1.3 s.
  - Material: el sitio de Quarks en `..\alba-labs\sitio-lentes\` (identidad, logo C10, el acople) y
    el GLB de la maqueta `..\alba-labs\lentes-labs\material\maqueta-patilla\labs-v5-patillas.glb`.
    Se leen, no se tocan.
  - **Cuidado:** a Quarks le falta la búsqueda formal de marca antes de publicar el nombre. Codex
    deja el nombre en una sola variable. Si al publicar no está lista, se muestra «Alba Labs».
  - Enlace: `/albalabs/` mientras Max decide dónde vive Quarks.
- **Vision Ops, la cocina vista desde arriba.** La escena se eleva a una vista aérea de un
  restaurante con recorridos y estaciones, y aparece un hallazgo (por ejemplo, la espera que
  terminó en una venta perdida). El enlace lleva a `/visionops/` y la imagen viaja.
  - Material: `assets/visionops/restaurante.glb` y sus `*-caminos.json`, o la imagen aérea de
    respaldo.
  - Lleva la etiqueta **«Recreación»**: no son datos de un cliente.
- **Amanece.** Al salir de Vision Ops, la noche se vuelve día en un solo degradado continuo, sin
  línea.

### 3. También hacemos (media pantalla, día)

Una franja compacta, de día, con una línea y su enlace cada una:

- **Órbita**, IA aplicada a la atención por WhatsApp, en piloto con Sankalpa (es de Alan);
- **IA Local**, en desarrollo;
- **Soluciones a la medida**, con el caso Anáhuac entregado;
- **Surface Ops**, medir un bache con una foto.

Al final, en su propia línea: **«Nuestra marca hermana: ACLAI SPACE»**, instrumentos para
satélites, con enlace a aclai.space (Alan confirma).

### 4. La historia (una pantalla, día)

- **Una frase de origen:** en 2021 empezamos con unos lentes para que una persona ciega supiera qué
  tiene enfrente.
- **Tres o cuatro hitos,** con foto: eAwards México 2024 (ganadores nacionales, con pase a la final
  global), Premio Estatal de la Juventud 2026, Phoenix Fire 2026 (segundo lugar) y uno más a
  elección de Codex.
- **El equipo:** Max, Alan y Alfonso (`assets/equipo.webp`).
- **Los logos** de dónde hemos estado (hoy desfilan en `assets/logos/`).
- **Sin montos.**

### 5. Las puertas (una pantalla, de vuelta a la noche con un degradado largo)

«¿Qué quieres ver?», con cuatro puertas. Cada una abre WhatsApp (56 1690 8570) con su mensaje ya
escrito:

- **Tengo un negocio** → Vision Ops, Órbita o soluciones;
- **Busco UNBLIND** → para mí, para alguien que acompaño o para una institución;
- **Hago cosas con Quarks** → makers;
- **Quiero colaborar** → aliado, prensa o inversión.

Debajo, el correo contacto@albavision.tech. Nada se envía desde la página: la persona decide en
WhatsApp.

### 6. El pie

El pie de hoy, ajustado al sistema nuevo, sólo en la portada.

## El sistema visual

- **Paleta:** la de siempre: marino `#0B1F3B`, azul `#2563EB`, azul claro `#8FB2FF`, papel `#F4F6FA`
  y las noches de `DESIGN.md`. **Sin colores nuevos ni degradados de adorno.**
- **Luz:** un solo cielo pintado a lo largo de la página: noche en la apertura y el viaje, amanecer
  al salir de Vision Ops, día en «También hacemos» y la historia, noche otra vez en las puertas.
  Los pasos de luz van en el aire entre secciones, nunca debajo de un texto.
- **Letra:** Hanken Grotesk 300; el énfasis, en itálica verdadera; sin negritas. Titulares de 2
  líneas como máximo.
- **El lenguaje propio: ver como máquina.** Puntos, recuadros, medidas y ondas, los mismos que
  usan el recorrido de UNBLIND y aclai.space. Eso une los tres capítulos.
- **Honestidad a la vista:** «Ilustración», «Concepto» y «Recreación» en una pastilla pequeña en la
  esquina, nunca como pie de foto.
- **Fuera:** líneas, cortes y cambios bruscos de tono; cajas y tarjetas con sombra; etiquetas o
  números arriba de las secciones; pies de foto descriptivos; texto en columnas apretadas.
- **Composición:** abierta, con el objeto como protagonista; contenedor de 1240 px y los márgenes
  de `DESIGN.md`.

## Los momentos de movimiento

| # | Momento | Cómo | Con «menos movimiento» |
|---|---|---|---|
| 1 | El ojo se abre | Una vez por sesión, en 3 s o menos, con «Saltar» | Se ve abierto, quieto |
| 2 | Entrar por el iris | Con el scroll, reversible (GSAP ScrollTrigger) | Corte directo al capítulo |
| 3 | La calle en puntos → la foto | Con el scroll | La foto con su frase |
| 4 | Las piezas de Quarks se juntan | El imán: un asentamiento de ~1.3 s, sin rebotes de más | Las piezas ya juntas |
| 5 | La cocina desde arriba | Con el scroll; recorridos que se dibujan | La vista aérea quieta, con el hallazgo |
| 6 | Amanece | Con el scroll | El día directo |
| 7 | El objeto viaja | View Transition de unos 400 ms hacia UNBLIND y Vision Ops | Cambio normal de página |
| 8 | Las puertas responden | Al pasar el cursor o con el foco | Igual, sin desplazamiento |

**Reglas:**

- Todo lo del scroll es reversible.
- Nada pasa sin que la persona lo provoque, salvo la apertura, que es una sola vez y se salta.
- Lenis sólo con mouse o trackpad y sin «menos movimiento»; en táctil, el scroll del sistema.
- La escena fija no esconde texto: lo que dice cada capítulo es texto real, legible con lector de
  pantalla y en orden.

## Rendimiento y técnica

- **Lo primero que se pinta es el titular** (texto): nada de 3D antes. three.js se pide después de
  pintar, cuando el viaje se acerca.
- **Un solo lienzo 3D para todo el viaje,** que cambia de capítulo; cada modelo (GLB con meshopt) se
  pide cuando su capítulo se acerca.
- **Cada capítulo tiene su imagen de respaldo** para cuando no hay 3D, el celular es modesto o hay
  «menos movimiento».
- **En celular:** menos puntos, resolución máxima de 1.5 y una resolución que baja sola si la
  animación va lenta (como en `unblind-recorrido.js`).
- **Lighthouse móvil de 90 o más:** mediana de tres corridas con el celular simulado de Lighthouse.
  Se mide antes (línea base) y al final.
- **Bibliotecas:**
  - **GSAP:** gratis para este uso, con su propia licencia, no MIT.
  - **Lenis:** licencia MIT.
  - **three.js 0.160:** el que ya usa el sitio, por importmap.
  - **Versiones fijas.** Se permite servir las bibliotecas desde el propio sitio en lugar de jsDelivr
    si eso ayuda al Lighthouse.
- **View Transitions** entre documentos: `@view-transition { navigation: auto; }` en la portada y en
  UNBLIND y Vision Ops, con un `view-transition-name` para la imagen. Sólo esas líneas en esas dos
  páginas. Con «menos movimiento», sin transición.
- **No se rompen los enlaces de las otras páginas** a la portada. Siguen funcionando
  `#proyecto-unblind`, `#proyecto-vision-ops`, `#proyecto-alba-labs`, `#proyecto-orbita`,
  `#proyecto-surface-ops`, `#alba-space` (ahora lleva a la mención de ACLAI), `#quienes-somos`,
  `#contacto` y `#alba-vision`, que hoy usan los menús de las subpáginas.
- **Inglés:** se regenera con `scripts/version-en/` (ver su LEEME). Los textos de los scripts eligen
  idioma con `<html lang>`.
- **Accesibilidad WCAG 2.2 AA:**
  - foco visible;
  - áreas de toque de 24 px o más;
  - contraste de 4.5:1 o más;
  - «Saltar al contenido» y «Saltar el viaje»;
  - todo usable con teclado y lector de pantalla;
  - nada que sólo se vea con el cursor;
  - versión quieta completa.

## Qué se dice y qué no

- **UNBLIND:** en desarrollo; no sustituye al bastón ni al perro guía.
- **Quarks:** concepto; nada fabricado; sin precio ni fechas; el nombre, con la salvedad de la marca.
- **Vision Ops:** en producción; las escenas son recreación.
- **Órbita:** piloto con Sankalpa.
- **ACLAI SPACE:** marca hermana, no proyecto de Alba Vision.
- **Sin montos de premios.** El equipo son tres; los fundadores, Max y Alan.

## Referencias

- **Lo nuestro:** el recorrido a oscuras de `/unblind/` (los puntos, la foto que se revela, el
  amanecer) y aclai.space (el lente que mira, el instrumento, el cielo).
- **Producto con 3D:** nothing.tech y las páginas de producto de Apple (por ejemplo, la de los
  AirPods Pro, donde el objeto se explica al bajar).
- **Sólo inspiración, sin copiar:** footer.design (pies), cta.gallery (llamados a la acción) y
  styles.refero.design.

## Pendientes de Max y Alan

1. **El titular:** el de Alan o uno nuevo (Codex propone variantes).
2. **La mención de ACLAI SPACE** en la portada (Alan).
3. **Si se muestra el nombre Quarks** antes de la búsqueda formal de marca.
4. **Dónde vivirá Quarks** (subpágina, subdominio o dominio propio).
5. **El visto bueno de Alan** al rediseño: el repo es suyo.

## La ruta para Codex

**Reglas:**

- Trabaja en la rama local `portada-nueva` (ya creada desde `alan/main`, con este archivo).
- Entrega por PR **en borrador** desde el fork `maxmerida77/alba`.
- **Nunca empujes a `alan`.**
- **Órbita no se toca** (`app/`, `netlify/`, `orbita-*`, `public/orbita/`).
- **No despliegues en Netlify.**
- Todo en español y en lenguaje claro.
- La rama `unblind-audio-pro` es otro trabajo, sólo local: no la toques.
- Cada fase cierra con un commit y una entrada en `docs/portada-nueva/AVANCE.md` (qué hiciste, qué
  mediste, qué falta).

| Fase | Qué | Entrega |
|---|---|---|
| 0. Línea base | Instala en este proyecto las skills de `jakubkrehel/skills` y deja `design-taste-frontend` sólo como revisor, sin su `gate.mjs`. Mide la portada de hoy: Lighthouse móvil y escritorio, axe y capturas a 1440, 1024, 390 y 360 | `docs/portada-nueva/linea-base/` |
| 1. La versión quieta | Las seis secciones con su contenido real, sin movimiento: el HTML, los estilos y el cielo pintado. Así debe verse con «menos movimiento». Propón 2 o 3 titulares | La portada leíble de punta a punta, con capturas |
| 2. El viaje | Un lienzo 3D: el ojo → UNBLIND → Quarks → Vision Ops → amanece, con imágenes de respaldo y la versión ligera para celular | El viaje funcionando, con capturas por capítulo |
| 3. El movimiento | GSAP ScrollTrigger, Lenis en computadora, la apertura del ojo y las View Transitions (con las líneas mínimas en UNBLIND y Vision Ops) | Los 8 momentos de la tabla |
| 4. Lo demás | También hacemos, la historia, las puertas con sus mensajes de WhatsApp, el pie y el inglés generado | La página completa en ES y EN |
| 5. La revisión | WCAG 2.2 (axe, teclado y lector de pantalla), «menos movimiento», Lighthouse móvil de 90 o más (mediana de 3), el revisor de diseño y capturas en los cuatro anchos. Corrige lo que salga | `docs/portada-nueva/revision/` |
| 6. El PR | PR en borrador hacia `UnoYCero/alba` desde el fork. La vista previa de Netlify la aprueba Max | El enlace del PR |

Si algo de esta dirección choca con la experiencia de uso o con el rendimiento, Codex lo anota en
`AVANCE.md`, propone otra salida y sigue con la más segura; no se detiene a preguntar salvo en lo
que toca a Alan.
