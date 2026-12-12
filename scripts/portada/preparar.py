"""Genera los datos del prototipo sin cargar modelos en el navegador de quien lo visita."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
LABS = RAIZ.parent / "alba-labs"
PUBLICO = RAIZ / "public"
THREE = Path(os.environ.get("MODULOS_AUDITORIA", RAIZ / "node_modules")) / "three"
GUION = RAIZ / "docs/portada-nueva/guion"
RECURSOS = {
    "muestrear.js": Path(__file__).with_name("muestrear.js"),
    "simbolo.svg": PUBLICO / "assets/simbolo.svg",
    "patillas.glb": LABS / "lentes-labs/material/maqueta-patilla/labs-v5-patillas.glb",
    "lentes.glb": LABS / "sitio-lentes/public/lentes.glb",
    "restaurante.glb": PUBLICO / "assets/visionops/restaurante.glb",
    "caminos.json": PUBLICO / "assets/visionops/restaurante-caminos.json",
}


def atender(ruta):
    nombre = urlparse(ruta.request.url).path.lstrip("/")
    if not nombre:
        ruta.fulfill(content_type="text/html", body="""<!doctype html><meta charset="utf-8">
            <script type="importmap">{"imports":{"three":"/three/build/three.module.js",
            "three/addons/":"/three/examples/jsm/"}}</script>""")
    elif nombre == "calle.js":
        fuente = (PUBLICO / "unblind-recorrido.js").read_text(encoding="utf-8")
        fuente += "\nexport {calle, persona, perro, PERSONAS, PERRO};"
        ruta.fulfill(content_type="text/javascript", body=fuente)
    elif nombre.startswith("three/"):
        ruta.fulfill(content_type="text/javascript", path=THREE / nombre[6:])
    elif nombre in RECURSOS:
        ruta.fulfill(path=RECURSOS[nombre])
    else:
        ruta.abort()


if __name__ == "__main__":
    GUION.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.environ.get(
            "CHROME_PATH", "C:/Program Files/Google/Chrome/Application/chrome.exe"))
        pagina = navegador.new_page()
        pagina.route("**/*", atender)
        pagina.goto("http://localhost/")
        datos = pagina.evaluate("async () => (await import('./muestrear.js')).generar()")
        # Un script clásico permite abrir el guion directamente en disco sin servidor.
        (GUION / "puntos.js").write_text(
            "// Generado con scripts/portada/preparar.py\nconst escena = " +
            json.dumps(datos, separators=(",", ":")) + ";\n", encoding="utf-8")
        navegador.close()
