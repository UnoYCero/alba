# Portada nueva de Alba Vision

Rama local `portada-nueva`. La [dirección aprobada](../../DIRECCION.md) rige el trabajo.

## Fase 0 · Línea base · 12 de diciembre de 2026

Medí la portada de `2aafe70` en Chrome 159 con servidor estático local y simulación de Lighthouse 13.8.0. Las tres corridas de rendimiento móvil dieron **90, 90 y 89** (mediana **90**), las de escritorio **100, 98 y 96** (mediana **98**). En móvil el contenido principal tardó 3,27 s de mediana. Se transfirieron 1,30 MB. Son mediciones de laboratorio. Descarté una serie interrumpida por tiempo de espera y repetí las seis corridas conectando Lighthouse a Chrome abierto por Playwright. [Resultados](linea-base/lighthouse.json)

Axe 4.14.1 detectó en los cuatro tamaños un nombre accesible que omite el texto visible «EN». El contraste y algunos atributos ARIA necesitan comprobación manual. La portada mide 8 310 px de alto a 1440 × 900 y 7 741 px a 390 × 844. [Informe](linea-base/axe.json) · [1440](linea-base/portada-1440.webp) · [1024](linea-base/portada-1024.webp) · [390](linea-base/portada-390.webp) · [360](linea-base/portada-360.webp)

Instalé en `.agents/skills` las 17 guías de [Jakub Krehel](https://github.com/jakubkrehel/skills/tree/f8457b0f6c786ae1342d20ecd85ef8e332d652a2) y adapté [design-taste-frontend](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0) a revisión manual, sin gancho de cierre ni gate.mjs. Licencias MIT incluidas. Son herramientas locales del proyecto.

Para repetir la medición en el estado de cada fase, usar Chrome, Python con Playwright y Pillow, y Node 24. Instalar las dependencias de trabajo con `npm install --prefix node_modules/portada-medicion lighthouse@13.8.0 axe-core@4.14.1 three@0.160.0`. En PowerShell, definir `$env:MODULOS_AUDITORIA = (Resolve-Path node_modules/portada-medicion/node_modules).Path` y ejecutar `python scripts/portada/medir.py linea-base` desde el sitio. Usar `quieta` o `revision` para los cortes posteriores.

Queda rehacer el arranque, acortar el recorrido y revisar el enlace de idioma.
