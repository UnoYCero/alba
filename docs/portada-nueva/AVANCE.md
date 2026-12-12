# Portada nueva de Alba Vision

Rama local `portada-nueva`. La [dirección aprobada](../../DIRECCION.md) rige el trabajo.

## Fase 0 · Línea base · 12 de diciembre de 2026

Medí la portada de `2aafe70` en Chrome 159 con servidor estático local y simulación de Lighthouse 13.8.0. Las tres corridas de rendimiento móvil dieron **90, 90 y 89** (mediana **90**), las de escritorio **100, 98 y 96** (mediana **98**). En móvil el contenido principal tardó 3,27 s de mediana. Se transfirieron 1,30 MB. Son mediciones de laboratorio. Descarté una serie interrumpida por tiempo de espera y repetí las seis corridas conectando Lighthouse a Chrome abierto por Playwright. [Resultados](linea-base/lighthouse.json)

Axe 4.14.1 detectó en los cuatro tamaños un nombre accesible que omite el texto visible «EN». El contraste y algunos atributos ARIA necesitan comprobación manual. La portada mide 8 310 px de alto a 1440 × 900 y 7 741 px a 390 × 844. [Informe](linea-base/axe.json) · [1440](linea-base/portada-1440.webp) · [1024](linea-base/portada-1024.webp) · [390](linea-base/portada-390.webp) · [360](linea-base/portada-360.webp)

Instalé en `.agents/skills` las 17 guías de [Jakub Krehel](https://github.com/jakubkrehel/skills/tree/f8457b0f6c786ae1342d20ecd85ef8e332d652a2) y adapté [design-taste-frontend](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0) a revisión manual, sin gancho de cierre ni gate.mjs. Licencias MIT incluidas. Son herramientas locales del proyecto.

Para repetir la medición en el estado de cada fase, usar Chrome, Python con Playwright y Pillow, y Node 24. Instalar las dependencias de trabajo con `npm install --prefix node_modules/portada-medicion lighthouse@13.8.0 axe-core@4.14.1 three@0.160.0`. En PowerShell, definir `$env:MODULOS_AUDITORIA = (Resolve-Path node_modules/portada-medicion/node_modules).Path` y ejecutar `python scripts/portada/medir.py linea-base` desde el sitio. Usar `quieta` o `revision` para los cortes posteriores.

Queda rehacer el arranque, acortar el recorrido y revisar el enlace de idioma.

## Fase 1 · Portada quieta · 12 de diciembre de 2026

La [portada en español](../../public/index.html) presenta el ojo, los tres proyectos, «También hacemos», el equipo y cuatro hitos, las puertas con mensajes visibles y el pie. Elegí ILAN 2022 como cuarto hito para mostrar la etapa universitaria. Los tres capítulos usan imágenes de menos de 120 KB, sin descargar modelos. El menú y los anclajes funcionan con teclado. Se conservan los estilos compartidos de las páginas de producto en sus archivos anteriores.

En Chrome con movimiento reducido, axe informó **cero infracciones** en los cuatro anchos. El inicio y los títulos ocupan como máximo dos líneas entre los seis tamaños probados (320, 360, 390, 768, 1024 y 1440). Comprobé los destinos internos, la apertura y cierre del menú con teclado y la coincidencia de los cuatro mensajes con sus enlaces, sin enviarlos. Falta la revisión con lector de pantalla de la fase 5. [Informe](quieta/axe.json) · [1440](quieta/portada-1440.webp) · [1024](quieta/portada-1024.webp) · [390](quieta/portada-390.webp) · [360](quieta/portada-360.webp)

La altura es de 6,7 pantallas a 1440 × 900 y 7,1 a 390 × 844. A 360 × 800 se necesitan 7,5 para conservar las fotos, el cuerpo de lectura y el mensaje de cada puerta antes de tocar. Preferí dejar crecer el contenido en pantallas estrechas. La alternativa es condensar la historia cuando se revise el movimiento. El amanecer y el regreso a noche suceden en dos tramos libres de texto.

### Titulares para Max y Alan

1. **La visión que acompaña el trabajo.** Usé el de Alan en la maqueta. La línea siguiente concreta la actividad y el origen de Alba.
2. **Visión artificial e IA, desde unos lentes hasta una cocina.** Explica la amplitud de Alba con dos objetos.
3. **Empezamos con unos lentes.** Abre desde el origen humano. Le seguiría «Hoy desarrollamos visión artificial e IA para personas y negocios».

El nombre para revisión se controla en `marcaModular` en `public/portada.js`. El contenido base dice Alba Labs y enlaza a `/albalabs/`. Antes de publicar quedan la búsqueda de marca, el destino de Quarks, el titular y la confirmación de Alan sobre ACLAI SPACE y el rediseño. El inglés se regenera en la fase 4.

## Fase 1b · Guion visual · 12 de diciembre de 2026

**En espera del OK de Max.** Revisar los [16 pares de cuadros](guion/index.html), el [ensayo interactivo](guion/prototipo.html) y los [tiempos y alternativas](guion/movimiento.md). El ensayo se abre en Chrome y se reproduce al pulsar el botón. Para ver el imán en detalle, recorrer de 6,9 a 8,2 segundos.

El ensayo usa el símbolo de Alba, el generador de la calle, la foto de Omar, las patillas V5, el frente ilustrado de Quarks y el restaurante con su ruta a caja. La V5 sólo tiene patillas. El frente se tomó del grupo `Frente` de la escena de presentación de Alba Labs para que se reconozca el concepto completo. El módulo se separa hacia abajo y afuera para distinguirlo de la patilla incluso en celular.

Comprobé las 32 imágenes en sus dos resoluciones, la carga de los enlaces del guion, reproducción completa de 12 segundos en Chrome, pausa, vuelta al inicio, barra, vista quieta y ausencia de errores de JavaScript durante el ensayo. Los WebP pesan 107 136 bytes para el ojo, 66 900 para la calle, 80 566 para los lentes y 105 196 para la cocina. Queda medir el rendimiento de la portada animada en la fase 5.

### Decisiones de uso y rendimiento

- El prototipo incluye 2,13 MB de datos para abrirlo desde el disco. Están fuera de la portada pública. Para el viaje conviene servir por separado los puntos precalculados de cada objeto. Descargar además los modelos completos duplicaría el trabajo y la transferencia.
- La foto de UNBLIND y la vista aérea de Vision Ops están fuera de la primera pantalla de destino. Llevar a la persona hasta ellas saltaría el inicio de esas historias. Los cuadros ensayan la salida del objeto mediante un fundido sobre la llegada. En la fase 3 usar la transición compartida sólo si el destino está visible y mantener la navegación habitual en los demás casos.
- El detector estático señaló posibles cruces de marino con marino y azul con azul claro en el cielo. La transición ocupa espacio libre. El contraste calculado sobre papel es 4,78 a 1 para azul y 15,24 a 1 para marino. Sobre noche, el azul claro da 9,47 a 1. Axe deja la comprobación del degradado para revisión manual. Repetirla en los estados animados.

El siguiente paso autorizado después del OK es la fase 2. El PR en borrador desde el fork corresponde a la fase 6.

## Fase 2 · Preparación local, ajuste 9

Max aprobó el guion con los [nueve ajustes](REVISION-GUION.md). Retiré del índice los 100 archivos de `.agents/` y añadí `/.agents/` a `.git/info/exclude`. Verifiqué que siguen en disco y Git reconoce la exclusión. El cambio neto del PR debe omitirlos. Siguen los ajustes del viaje.

## Fase 2 · El viaje · 12 de diciembre

Apliqué los ajustes 1 a 7. Emparejé regiones vecinas antes de exportar los puntos y mantuve encendida la estrella al abrirse. La calle pierde los bordes, pasa por una retícula de luminosidad y revela la foto y el remate. Las tres escenas conservan descripción, estado y enlace. Agregué las marcas HTML y el módulo de la maqueta con aumento mientras está separado. Los dos cambios de luz ocupan 60 svh cada uno.

Probé en Chrome a 1440 y 390 px con WebGL por software. [Calle](viaje/calle-1440.webp), [foto](viaje/foto-390.webp), [cámara separada](viaje/modulo-390.webp), [acople](viaje/lentes-1440.webp) y [cocina](viaje/cocina-390.webp). Se reproducen con `python scripts/portada/viaje.py viaje`. Cada forma ocupa 400 000 bytes en computadora y 192 000 en celular. Three.js se usa para preparar los datos. En la portada basta WebGL 2 y se evita descargar los modelos. Hay respaldo si falta aceleración o se pierde el contexto.

Al cruzar el titular, los puntos bajan de intensidad. La luz más larga deja unas 7,1 pantallas en computadora y 8,1 en celular. Para acercarnos a siete se puede compactar el espacio entre bloques. Conservé el tamaño del texto y los dos pasos de luz solicitados. Falta afinar el ritmo, hacer viajar los nombres (ajuste 8) y medir la entrega completa.

## Fase 3 · Los ocho momentos · 12 de diciembre

El ojo se abre durante 1,1 s una vez por sesión y se puede saltar. El desplazamiento guía las formas, la retícula, el trazo y la luz. El imán tarda 1,3 s. Sumé inclinación limitada a 2,5°, lectura opcional con el audio existente, palabras que ganan contraste y puertas que responden al foco. Para el ajuste 8 conecté cada título con la firma de su página mediante cuatro líneas de CSS en cada destino. Se conservan los enlaces normales.

GSAP y ScrollTrigger 3.15.1 se sirven localmente al empezar a bajar. Lenis 1.3.30 se limita a equipos sin tacto y con puntero fino. Ante un salto largo manda la posición real del navegador para que la imagen alcance al texto. En Chrome comprobé el salto de apertura, el enlace a UNBLIND, el indicador de capítulo y la activación y detención de audio. Al activar menos movimiento se retiraron Lenis y el lienzo. Queda revisar en dispositivos físicos el giro y la escucha con audífonos.

## Fase 4 · Historia, puertas e inglés · 12 de diciembre

Completé las cinco fotos con una capa de puntos y recuadros manuales, un lente de 120 px y «Ver como Alba» para teclado y tacto. «También hacemos», las menciones de la historia y el pie conservan sus enlaces. El mensaje de cada puerta queda visible desde antes del toque, para que se sepa qué abrirá WhatsApp.

Regeneré sólo la portada con `python scripts/version-en/generar_en.py --portada`. Las 114 cadenas tienen correspondencia. En Chrome comprobé los cinco controles de foto por idioma, el selector y los ocho mensajes frente a sus enlaces, sin enviarlos. El detector de español señala el selector ES intencional y una cita previa de UNBLIND. Se conserva el nombre de revisión en una variable y el destino de Labs. Falta la revisión conjunta.

## Fase 5 · Revisión · 12 de diciembre

[Capturas, resultados, observaciones y cómo repetir las pruebas](revision/LEEME.md). Repetí Lighthouse tras los ajustes. Móvil dio **94, 94 y 96** (mediana **94**, antes 90). Escritorio dio **100, 100 y 100** (antes 98). El contenido principal móvil pasó de 3,27 a 2,78 s de mediana. Son mediciones locales.

Axe no detectó infracciones en los cuatro anchos. Revisé teclado, contraste de la paleta, lectura simulada con Guidepup en los dos idiomas, menos movimiento y respaldo ante fallos. El menú móvil indica el capítulo sin necesidad de abrirlo. Corregí el retorno de las imágenes al terminar una descarga lenta, la óptica de la imagen quieta y la espera de las imágenes para las capturas. Las cuatro transiciones de producto se activaron en Chrome. El revisor de diseño se usó sólo para leer las capturas.

Queda validar con lector de pantalla de sistema, audífonos y teléfonos físicos. En 360 px la portada animada ocupa unas 8,4 pantallas. Para conservar la legibilidad y los dos intervalos de 60 svh, preferí aceptar ese largo y dejar una propuesta en la revisión. Sigue el PR en borrador.

## Fase 6 · PR en borrador · 12 de diciembre

Abrí el [PR 54](https://github.com/UnoYCero/alba/pull/54) desde `maxmerida77/alba:portada-nueva` hacia `UnoYCero/alba:main`. La rama local sigue la del fork. Revisé el destino de escritura y la lista de cambios frente a la base. No aparece ningún archivo de las guías locales, Órbita o Netlify. No hubo despliegue.

Quedan para Max y Alan el titular, la mención de ACLAI SPACE y el uso y destino de Quarks. Alan revisa el rediseño y Max decide sobre la vista previa. El PR queda en borrador.
