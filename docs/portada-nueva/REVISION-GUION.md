# Revisión del guion visual (fase 1b)

Claude, 12-dic-2026, contra [DIRECCION.md](../../DIRECCION.md). Revisé los 16 pares de cuadros, la
portada quieta y el prototipo, recorrido de 0 a 12 s cada medio segundo en Chrome: sin errores de
JavaScript y entre 5 y 33 ms por cuadro, aun sin tarjeta gráfica.

## Lo que cumple

- **La historia y el orden:** el ojo, UNBLIND, Quarks, Vision Ops, el amanecer, «También hacemos»
  con ACLAI SPACE como marca hermana, la historia compacta, las puertas y el pie.
- **La primera pantalla:** el titular de Alan, con la línea que dice qué hace Alba.
- **Las puertas** muestran su mensaje antes de abrir WhatsApp.
- **La honestidad:** las etiquetas «Ilustración», «Concepto» y «Recreación», y «uniría» en Quarks.
- **El largo:** 6.7 pantallas en computadora y 7.1 en celular.
- **Las anclas** que usan las otras páginas siguen ahí.
- **Accesibilidad:** axe sin infracciones.
- **Rendimiento:** imágenes de respaldo de menos de 120 KB, y los puntos precalculados en 16 bits
  (50 000 en computadora, 24 000 en celular).
- **Los valores de `movimiento.md`** coinciden con la dirección, y el imán se asienta una sola vez.
- **El nombre Quarks** está en una sola variable. La línea base de Lighthouse móvil da 90.

## Ajustes para la fase 2 (en este orden)

1. **Los cambios de forma pasan por una nube sin forma.**
   - Pasa a los 6.0 s (de la calle a los lentes) y a los 9.5 s (de los lentes a la cocina): todo se
     vuelve una mancha antes de tomar la forma nueva. Se lee como niebla, no como arena que se
     reacomoda.
   - A los 2.0 s hay un instante casi vacío: la estrella del iris se apaga antes de que aparezca la
     calle.
   - **Qué hacer:** que una forma fluya a la siguiente sin perder silueta, emparejando los puntos por
     su lugar (vecinos con vecinos) y con menos ondulación a medio camino. La estrella del iris se
     abre y se vuelve la calle, sin cuadro vacío.
2. **La foto aparece de golpe, como una tarjeta.**
   - La dirección pide que los puntos se vuelvan la foto, como en la página de UNBLIND: la foto
     primero en una retícula de puntos y luego la foto (ver `dibujarPuntos` en `unblind.js`).
   - **«Esta calle es real.» es el remate del capítulo:** va como texto grande a la izquierda, no
     como una pastilla chica en la esquina.
3. **Falta «ver como máquina» encima de la escena.** Ni la calle ni los lentes ni la cocina tienen
   las marcas en HTML que pide la dirección. Por ejemplo:
   - en la calle, «Omar · rostro registrado» y «Perro guía»;
   - en los lentes, «Módulo de cámara» y «Patilla»;
   - en la cocina, «Fila · 41 s» y «Caja».

   Es el lenguaje que une los tres capítulos.
4. **El módulo de Quarks es un cubo blanco.**
   - Se lee como una pieza de relleno. Usa la forma del módulo de la identidad o de la maqueta de
     Quarks.
   - Y que empiece separado: hoy aparece pegado (6.5 s), se separa (7.0 s) y vuelve.
5. **La calle está recortada en un rectángulo duro.** Los puntos terminan en un borde recto arriba y
   a los lados. Que se desvanezcan hacia la noche.
6. **El amanecer se ve como una franja azul brillante.**
   - En la portada quieta, el paso de noche a día dura el 24 % de la pantalla y pasa por azul claro
     saturado. Se lee como un corte o un degradado de adorno, justo lo que Max no quiere.
   - **Qué hacer:** más largo (60 a 80 % de la pantalla), por tonos apagados entre marino y papel y
     con curva suave. Igual al volver a la noche antes de las puertas.
7. **En el viaje animado, cada capítulo conserva la línea de qué es, su estado y su enlace.**
   - La versión quieta los tiene («Lentes que les cuentan a las personas ciegas…», «En desarrollo»,
     «Conoce UNBLIND»).
   - Los cuadros del viaje sólo muestran el nombre y la frase. Un aliado que no conoce UNBLIND no
     sabría qué es.
8. **El objeto que viaja.**
   - De acuerdo con lo que propone Codex: la foto y la escena no están en la primera pantalla de
     destino.
   - Lo que viaja es **el nombre del producto** («UNBLIND», «Vision Ops»), que sí está arriba en las
     dos páginas, con un fundido para lo demás.
   - Sigue siendo sólo el mínimo de líneas en esas dos páginas.
9. **Las skills no van en el PR.**
   - Codex instaló las 17 guías de `jakubkrehel/skills` en `.agents/skills` y quedaron en git, en
     el repo de Alan. Max pidió las de movimiento, interfaz, letra y accesibilidad.
   - **Qué hacer:** sacar `.agents/` de git con un commit, dejarla en `.git/info/exclude` para
     seguir usándola en local, y que el PR no la lleve.

## Veredicto

**Max dio el OK el 12-dic-2026 («OK, con ajustes»).** Codex sigue con la fase 2 y las siguientes.

**OK para seguir a la fase 2**, con estos nueve ajustes como parte de ella. Los ajustes 1 a 3 son
los que hacen que el viaje se sienta de primer nivel; no hace falta otra parada para verlos: se
revisan con las capturas de la fase 5.
