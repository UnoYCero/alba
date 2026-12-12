# Movimiento de la portada

[Cuadros en computadora y celular](index.html) · [Prototipo de 12 segundos](prototipo.html)

El ensayo se abre desde el disco. Pulsa **Reproducir** o mueve la barra en ambos sentidos. La barra permite comparar el módulo separado a los 6,9 s con el acople a los 8,2 s. El reloj sirve para revisar la coreografía. En el sitio, la persona dará el ritmo al bajar o subir.

## Los ocho momentos

| Momento | Qué cambia | Tiempo y control previstos | Con menos movimiento |
| --- | --- | --- | --- |
| Apertura | El trazo del ojo se abre sobre el titular ya legible. | 1,1 s, una vez por sesión. «Saltar» deja el último cuadro. | Ojo abierto. |
| Iris | Crece la estrella central y sus puntos abren paso a la calle. | 1,25 a 2,7 s del ensayo. En la portada sigue el desplazamiento reversible. | Paso directo al capítulo. |
| UNBLIND | Se iluminan Omar y el perro entre los demás puntos. La foto ocupa la escena de 3,35 a 5 s, con pausa de lectura al centro. | La persona controla la revelación. El audio sólo se activará al pedirlo. | Foto y frase completas. |
| Quarks | Entre 5 y 6,9 s aparecen los lentes. El módulo recorre la distancia hasta la patilla y se asienta una vez. | Imán de 6,9 a 8,2 s. El avance ocupa el 82 % y el ajuste final el 18 %, con una desviación máxima del 1,8 % del recorrido. | Módulo puesto. |
| Vision Ops | De 8,5 a 10,4 s se forma el restaurante. De 10,4 a 11,6 s se dibuja la ruta de la fila a la caja. El hallazgo queda hasta los 12 s. | Cambio de forma reversible. La ruta usa las coordenadas de la recreación. | Vista aérea con la ruta y el hallazgo. |
| Amanecer | En la portada el marino se mezcla con papel y llega al día antes del siguiente texto. A la salida de la historia se invierte. | Tras la revisión se reservan 60 svh en cada sentido. El ensayo original mostraba 24 svh. | El mismo fondo estático. |
| Cambio de página | El nombre del producto acompaña la navegación, según el ajuste 8. Los cuadros de llegada son composiciones de prueba sobre la primera pantalla real de cada destino. | 400 ms si hay destino visible. Si queda fuera de la primera pantalla, fundido de salida sin desplazar la página de llegada. | Navegación normal. |
| Puertas | La opción con foco cambia de color. La persona puede leer el mensaje antes de abrir WhatsApp. | 160 ms y 4 px en escritorio. En táctil el mensaje queda visible. | Foco visible sin desplazamiento. |

## Ritmo para la integración

- Enlaces y foco, 160 ms. Menú, lente y pastillas, 320 ms. Salida suave con `cubic-bezier(.16,1,.3,1)`.
- Primero se transforma el objeto. Después, el texto gana contraste durante 700 ms con 70 ms entre palabras. Los textos se mantienen íntegros en el orden de lectura. La apertura muestra el titular desde el inicio.
- Al cargar la nube, fundido de 600 ms. Para las formas, `scrub: 0.8` y `cubic-bezier(.65,0,.35,1)`. En el ensayo se aproxima la curva con una interpolación suave, un retraso de hasta el 30 % según la posición y una ondulación intermedia.
- Inclinación máxima prevista de 2,5°. Lenis sólo con puntero fino, sin movimiento reducido. En táctil se conserva el desplazamiento del sistema. En iPhone se evita solicitar permisos. Con movimiento reducido, estados finales y fundidos de hasta 200 ms.
- El lente de las fotos tendrá 120 px. El botón «Ver como Alba» dará acceso a la misma capa con teclado o tacto. El ensayo se concentra en la nube y el imán. Las interacciones de la portada se integran tras la aprobación.

## Cómo se hicieron los cuadros

El ojo procede del símbolo de Alba. La calle usa las funciones de `unblind-recorrido.js` y la foto de Omar. Las patillas y el módulo proceden de la maqueta V5. El grupo `Frente` de la escena de presentación de Quarks completa los aros y las micas. La cocina procede de `restaurante.glb` con la ruta `fila-y-caja` de su archivo de caminos. Los rótulos «Ilustración», «Concepto» y «Recreación» identifican el material de cada capítulo.

El prototipo dibuja una geometría en WebGL 2. Cada forma contiene 50 000 posiciones y una intensidad, en enteros de 16 bits. En celular se muestran 24 000 puntos y la resolución se limita a 1,5. Con movimiento reducido o sin WebGL se usan imágenes quietas. El archivo local `puntos.js` reúne las formas para que el ensayo funcione al abrirlo directamente. La portada quieta sólo solicita imágenes. Para la integración conviene partir los datos por forma y cargar cada archivo binario cuando se acerque su capítulo.

Desde la raíz de `sitio-web`, con el entorno de [la línea base](../AVANCE.md) y los modelos de Alba Labs disponibles, se reproducen los materiales en este orden.

1. `python scripts/portada/preparar.py --guion` muestrea las superficies con Three.js 0.160.0 y su lector de Meshopt. Sin el argumento se regeneran los binarios de la portada con NumPy.
2. `python scripts/portada/respaldos.py` exporta el ojo, los lentes y la cocina a WebP. Para UNBLIND se usa la fotografía existente.
3. `python scripts/portada/cuadros.py` recorre el prototipo y la portada en Chrome a 1440 × 900 y 390 × 844. Las llegadas se componen sólo en memoria.
