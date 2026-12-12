"""Exporta las vistas de respaldo con el módulo de cámara de la portada integrada."""
import io
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

raiz = Path(__file__).resolve().parents[2]
guion = raiz / "docs/portada-nueva/guion"
destino = raiz / "public/assets/portada"
destino.mkdir(exist_ok=True)
with sync_playwright() as pw:
    navegador = pw.chromium.launch(executable_path=os.environ.get(
        "CHROME_PATH", "C:/Program Files/Google/Chrome/Application/chrome.exe"),
        args=["--enable-unsafe-swiftshader"])
    pagina = navegador.new_page(viewport={"width": 1240, "height": 930})
    pagina.route("http://localhost/", lambda ruta: ruta.fulfill(content_type="text/html",
        body='<style>body{margin:0;background:#03081a}canvas{display:block}</style><canvas></canvas>'))
    pagina.route("http://localhost/portada-nube.js", lambda ruta: ruta.fulfill(
        path=raiz / "public/portada-nube.js", content_type="text/javascript"))
    pagina.route("**/puntos-quarks.bin", lambda ruta: ruta.fulfill(path=destino / "puntos-quarks.bin"))
    pagina.goto("http://localhost/")
    pagina.add_script_tag(path=str(guion / "puntos.js"))
    pagina.add_script_tag(path=str(guion / "nube.js"))
    pagina.evaluate("() => { window.pintar = crearNube(document.querySelector('canvas')); }")
    for nombre, ancho, alto in [("ojo", 1240, 650), ("lentes", 1120, 780), ("cocina", 1120, 880)]:
        pagina.evaluate("""async ([desde, ancho, alto]) => {
            const lienzo = document.querySelector("canvas");
            lienzo.style.width = ancho + "px";
            lienzo.style.height = alto + "px";
            if (desde === "lentes") {
                const { crearNube } = await import("/portada-nube.js");
                const nuevo = lienzo.cloneNode();
                lienzo.replaceWith(nuevo);
                const nube = crearNube(nuevo, false);
                await nube.cargar("quarks");
                nube.pintar({desde:"quarks", hasta:"quarks", avance:0, apertura:1, iris:0, iman:0, giro:[0,0]});
                window.anterior = lienzo;
            } else pintar({ desde, muestra: true });
        }""", [nombre, ancho, alto])
        toma = pagina.locator("canvas").screenshot()
        if nombre == "lentes":
            pagina.evaluate("document.querySelector('canvas').replaceWith(window.anterior)")
        imagen = Image.open(io.BytesIO(toma))
        for calidad in range(92, 44, -4):
            archivo = destino / f"{nombre}.webp"
            imagen.save(archivo, quality=calidad, method=6)
            if archivo.stat().st_size <= 120000:
                break
        print(nombre, calidad, archivo.stat().st_size, flush=True)
        assert archivo.stat().st_size <= 120000
    navegador.close()
