"""Fotogramas del ensayo y de la portada. Los ajustes de toma sólo viven en la página de prueba."""
import io
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
PUBLICO = RAIZ / "public"
GUION = RAIZ / "docs/portada-nueva/guion"
MEDIDAS = [(1440, 900), (390, 844)]


def capturar(pagina, nombre):
    imagen = Image.open(io.BytesIO(pagina.screenshot()))
    assert imagen.size == (pagina.viewport_size["width"], pagina.viewport_size["height"])
    imagen.save(GUION / "cuadros" / f"{nombre}-{imagen.width}.webp", quality=87)


def preparar(pagina, archivo):
    pagina.goto(archivo.as_uri(), wait_until="load")
    pagina.evaluate("""async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => {i.loading = 'eager'; return i.decode()}));
    }""")
    assert pagina.evaluate("document.documentElement.scrollWidth <= innerWidth")


def centrar(pagina, selector):
    pagina.locator(selector).first.evaluate("""el => {
        const rect = el.getBoundingClientRect();
        scrollBy(0, rect.top + rect.height / 2 - innerHeight / 2 - 26);
    }""")


def ensayo(pagina):
    preparar(pagina, GUION / "prototipo.html")
    assert pagina.evaluate("typeof dibujar === 'function'")
    pagina.locator("button").click()
    pagina.wait_for_function("instante > 1300")
    pagina.locator("button").click()
    assert pagina.evaluate("cuadro === 0")
    pagina.locator("input").press("Home")
    assert pagina.evaluate("instante === 0")
    pagina.add_style_tag(content="""
        footer {visibility:hidden; padding-block:0; height:38px; overflow:hidden}
        header a {visibility:hidden}
        header {padding-block:14px}
    """)
    for nombre, tiempo in [
        ("iris", 1680), ("calle", 3170), ("foto", 4280), ("cambio", 5880),
        ("separado", 6900), ("acople", 8140), ("altura", 9450), ("cocina", 11900),
    ]:
        pagina.evaluate("t => mostrar(t)", tiempo)
        capturar(pagina, nombre)
    pagina.emulate_media(reduced_motion="reduce")
    pagina.evaluate("mostrar(7200)")
    assert pagina.locator("#respaldo").is_visible() and not pagina.locator("canvas").is_visible()
    pagina.emulate_media(reduced_motion="no-preference")


def portada(pagina):
    preparar(pagina, PUBLICO / "index.html")
    capturar(pagina, "apertura")
    pagina.add_script_tag(path=str(GUION / "puntos.js"))
    pagina.add_script_tag(path=str(GUION / "nube.js"))
    pagina.evaluate("""() => {
        const ojo = document.querySelector('.ojo');
        const c = document.createElement('canvas');
        c.style.cssText = 'position:absolute;left:' + ojo.x + 'px;top:' + ojo.y + 'px;width:' +
            ojo.width + 'px;height:' + ojo.height + 'px';
        ojo.style.visibility = 'hidden';
        document.body.append(c);
        crearNube(c)({desde:'ojo', apertura:.36});
        const saltar = document.createElement('button');
        saltar.textContent = 'Saltar';
        saltar.style.cssText = 'position:absolute;right:5%;bottom:4%;font:inherit;color:var(--claro);background:none;border:0;padding:12px';
        document.body.append(saltar);
    }""")
    capturar(pagina, "abrir")
    pagina.evaluate("() => { scrollTo(0, document.querySelector('.dia').offsetTop - innerHeight * .23) }")
    capturar(pagina, "amanecer")
    pagina.locator(".historia").evaluate("el => el.scrollIntoView()")
    capturar(pagina, "historia")
    pagina.locator(".opciones a").last.focus()
    centrar(pagina, ".puertas")
    capturar(pagina, "puertas")
    pagina.evaluate("document.activeElement.blur()")
    pagina.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    capturar(pagina, "pie")


def llegada(pagina, nombre, directorio, archivo):
    # Ensayo del último instante antes de entregar la navegación al destino.
    # La página de destino se abre en su primera pantalla, sin desplazarla.
    pagina.goto((PUBLICO / directorio / "index.html").as_uri(), wait_until="domcontentloaded")
    pagina.evaluate("document.fonts.ready")
    pagina.evaluate("""async url => {
        const capa = document.createElement('div');
        capa.style.cssText = 'position:fixed;inset:0;z-index:900;background:rgba(3,8,26,.28);pointer-events:none';
        const objeto = new Image();
        objeto.src = url;
        await objeto.decode();
        const movil = innerWidth < 760;
        const cocina = url.endsWith("cocina.webp");
        objeto.style.cssText = 'position:absolute;object-fit:contain;opacity:.84;border-radius:16px;width:auto;' +
          (movil ? 'left:50%;transform:translateX(-50%);' : 'right:12%;top:22%;max-height:55vh;max-width:48vw;');
        if (movil && cocina) objeto.style.cssText += 'top:17.5%;width:90%;height:27%;object-fit:cover';
        if (movil && !cocina) objeto.style.cssText += 'top:10%;height:16%';
        if (cocina) objeto.style.maskImage = 'radial-gradient(ellipse, black 42%, transparent 74%)';
        capa.append(objeto);
        document.body.append(capa);
    }""", (PUBLICO / "assets" / archivo).as_uri())
    capturar(pagina, nombre)


if __name__ == "__main__":
    (GUION / "cuadros").mkdir(exist_ok=True)
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.environ.get(
            "CHROME_PATH", "C:/Program Files/Google/Chrome/Application/chrome.exe"),
            args=["--enable-unsafe-swiftshader", "--allow-file-access-from-files"])
        for ancho, alto in MEDIDAS:
            pagina = navegador.new_page(viewport={"width": ancho, "height": alto})
            errores = []
            pagina.on("pageerror", lambda error: errores.append(str(error)))
            ensayo(pagina)
            portada(pagina)
            assert not errores, errores
            pagina.route("**/*", lambda r: r.abort() if r.request.resource_type == "script"
                         or r.request.url.startswith("https:") else r.continue_())
            pagina.emulate_media(reduced_motion="reduce")
            llegada(pagina, "destino-calle", "Unblind", "unblind/calle-real.webp")
            llegada(pagina, "destino-cocina", "visionops", "portada/cocina.webp")
            pagina.close()
            print(ancho, "completado", flush=True)
        navegador.close()
