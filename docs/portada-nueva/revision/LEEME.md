# Revisión de la portada · 12 de diciembre de 2026

Las capturas se tomaron con Chrome sobre el sitio local. Cada columna muestra el mismo ancho. Los cuadros del viaje usan WebGL por software. La última fila muestra la página completa con movimiento reducido.

| Momento | 1440 | 1024 | 390 | 360 |
| --- | --- | --- | --- | --- |
| Inicio | [Ver](portada-1440.webp) | [Ver](portada-1024.webp) | [Ver](portada-390.webp) | [Ver](portada-360.webp) |
| Calle | [Ver](calle-1440.webp) | [Ver](calle-1024.webp) | [Ver](calle-390.webp) | [Ver](calle-360.webp) |
| Foto | [Ver](foto-1440.webp) | [Ver](foto-1024.webp) | [Ver](foto-390.webp) | [Ver](foto-360.webp) |
| Cámara separada | [Ver](modulo-1440.webp) | [Ver](modulo-1024.webp) | [Ver](modulo-390.webp) | [Ver](modulo-360.webp) |
| Acople | [Ver](lentes-1440.webp) | [Ver](lentes-1024.webp) | [Ver](lentes-390.webp) | [Ver](lentes-360.webp) |
| Cocina | [Ver](cocina-1440.webp) | [Ver](cocina-1024.webp) | [Ver](cocina-390.webp) | [Ver](cocina-360.webp) |
| Página quieta | [Ver](quieta-1440.webp) | [Ver](quieta-1024.webp) | [Ver](quieta-390.webp) | [Ver](quieta-360.webp) |

## Rendimiento

| Lighthouse 13.8.0 | Tres corridas finales | Mediana inicial | Mediana final |
| --- | --- | --- | --- |
| Móvil simulado | 94, 94, 96 | 90 | 94 |
| Escritorio | 100, 100, 100 | 98 | 100 |

En móvil, el contenido principal apareció en 2,78 s de mediana. El navegador transfirió 929 292 bytes en la medición. La primera serie de integración había dado 86, 95 y 96 en móvil. Al cerrar los cambios repetí ambas series completas. Las cifras corresponden al laboratorio local, con variación entre corridas. [Línea base](../linea-base/lighthouse.json) · [Medición final](lighthouse.json)

## Lectura, teclado y alternativas

- [axe 4.14.1 en la portada](axe.json) y [pruebas en español e inglés con movimiento reducido](accesibilidad.json). Las reglas automáticas de WCAG hasta 2.2 AA no detectaron infracciones. El contraste de algunos fondos queda para revisión manual. Las combinaciones de color calculadas dan 4,78 a 1 para el azul sobre papel, 15,24 para marino sobre papel, 8,77 para azul claro sobre el fondo del menú y 18,42 para papel sobre noche. Revisé los rótulos sobre su fondo en las capturas. No se midió cada cuadro intermedio.
- Recorrí el salto al contenido, el menú móvil con Intro y Escape, el salto del viaje, el lente con espacio e Intro y las puertas con Tab. No hubo controles visibles de menos de 24 px, anclas internas rotas ni desplazamiento horizontal en los ocho casos con movimiento reducido.
- El lector virtual Guidepup recorrió los siete títulos y los cinco botones de foto hasta el final en los dos idiomas. Falta una sesión con un lector de pantalla de sistema y una persona usuaria. La prueba automatizada no certifica conformidad.
- Con movimiento reducido no se descargan puntos ni se inicializan GSAP y Lenis. Al bloquear el archivo de los lentes apareció el respaldo. A 360 px sin JavaScript se conservaron los tres destinos y las cuatro puertas.
- En Chrome verifiqué el cambio de documento y el nombre compartido de cada producto en ambos idiomas, y su ausencia con movimiento reducido. Durante esa prueba se bloquearon solicitudes externas, por lo que no se evaluaron las escenas internas de los destinos.

## Segunda lectura visual

En 1440 y 1024 px la foto y el remate tienen espacio propio. Los recortes muestran al equipo y apartan los montos de premios. En 390 y 360 px el nombre del capítulo quedaba dentro del menú plegado. Ahora acompaña a la marca. El lente tiene un botón visible y la lectura de las puertas no depende del cursor. La primera captura larga en móvil se adelantó a la carga de la cocina. Ahora la prueba espera a que se decodifiquen las imágenes.

Con el contenido inicial y el viaje, la altura de la página equivale a 7,1, 7,3, 7,9 y 8,4 pantallas, respectivamente. El alto varía al activar los controles de fotos y según el idioma. Se mantuvieron ambos pasos de luz de 60 svh y el texto completo. Si se necesita llegar a siete en el teléfono más angosto, propongo resumir los hitos y volver a medir antes de reducir la letra o el espacio de toque.

## Repetición local

Desde la carpeta del sitio, usa el entorno de [la fase 0](../AVANCE.md) y agrega las dependencias locales de prueba.

```powershell
npm install --prefix node_modules/portada-medicion @guidepup/virtual-screen-reader@0.33.0 esbuild@0.28.2
$env:MODULOS_AUDITORIA = (Resolve-Path node_modules/portada-medicion/node_modules).Path
python scripts/portada/medir.py revision
python scripts/portada/accesibilidad.py
python scripts/portada/viaje.py revision
```
