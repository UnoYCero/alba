"""Recorre ambas portadas con teclado, axe y el lector virtual de Guidepup."""
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import subprocess
import io

from PIL import Image
from playwright.sync_api import sync_playwright
from medir import RAIZ, CHROME, MODULOS, TAMANOS, Servidor, guardar

DESTINO = RAIZ / "docs/portada-nueva/revision"
LECTOR = MODULOS.parent / "lector.js"
COMPILAR = """require('esbuild').buildSync({stdin:{
contents:"import {virtual} from '@guidepup/virtual-screen-reader'; window.lector=virtual",
resolveDir:process.cwd()},bundle:true,outfile:'lector.js'})"""


def probar(navegador, url, ancho, alto, idioma):
    pagina = navegador.new_page(viewport={"width": ancho, "height": alto},
                                reduced_motion="reduce", has_touch=ancho < 761)
    errores = []
    pagina.on("pageerror", lambda e: errores.append(str(e)))
    pagina.goto(url + ("en/" if idioma == "en" else ""))
    pagina.evaluate("document.fonts.ready")
    pagina.locator(".historia").scroll_into_view_if_needed()
    pagina.wait_for_function("document.querySelectorAll('.ver').length===5", timeout=5000)
    pagina.evaluate("""async () => {
      await Promise.all([...document.images].map(i=>{ i.loading='eager'; return i.decode(); }));
      scrollTo(0,0);
    }""")
    pagina.add_script_tag(path=str(MODULOS / "axe-core/axe.min.js"))
    pagina.add_script_tag(path=str(LECTOR))
    informe = pagina.evaluate("""async () => {
      const axeResultado = await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
      const lector=window.lector;
      await lector.start({container:document.body});
      for(let i=0;i<500 && await lector.lastSpokenPhrase()!=="end of document";i++) await lector.next();
      const lectura=await lector.spokenPhraseLog();
      await lector.stop();
      const mensajes=[...document.querySelectorAll('.opciones a')];
      const enlaces=[...document.querySelectorAll('a[href^="#"]')];
      return {
        ancho:innerWidth, alto:innerHeight, anchoTotal:document.documentElement.scrollWidth,
        pantallas:+(document.documentElement.scrollHeight/innerHeight).toFixed(2),
        infracciones: axeResultado.violations.map(v=>[v.id,v.nodes.map(x=>x.target)]),
        pendientes:axeResultado.incomplete.map(v=>v.id),
        enlacesRotos:enlaces.filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash),
        mensajes:mensajes.filter(a=>a.querySelector('small').textContent===new URL(a.href).searchParams.get('text')).length,
        quieta:!window.Lenis && !window.ScrollTrigger && !document.querySelector('body.con-nube')
          && !performance.getEntriesByType('resource').some(r=>r.name.endsWith('.bin')),
        titulos:lectura.filter(t=>t.startsWith('heading,')), fin:lectura.at(-1),
        botones:lectura.filter(t=>!t.startsWith('end of') && t.includes('button') && /Ver como|See through/.test(t)).length,
        controlesChicos:[...document.querySelectorAll('button,a')].filter(e=>e.offsetWidth && (e.offsetHeight<24||e.offsetWidth<24)).map(e=>e.innerText)
      }
    }""")
    if idioma == "es":
        foto = Image.open(io.BytesIO(pagina.screenshot(full_page=True)))
        foto.save(DESTINO / f"quieta-{ancho}.webp", quality=81)
    pagina.keyboard.press("Tab")
    informe["salto"] = pagina.evaluate("document.activeElement.hash")
    if ancho <= 760:
        pagina.locator(".abrir").press("Enter")
        assert pagina.evaluate("document.activeElement.closest('nav') !== null")
        pagina.keyboard.press("Escape")
        assert pagina.evaluate("document.activeElement.matches('.abrir')")
    pagina.locator(".viaje .saltar").press("Enter")
    pagina.wait_for_timeout(100)
    informe["destino"] = pagina.evaluate("location.hash")
    pagina.locator(".ver").first.press("Space")
    assert pagina.locator(".ver").first.get_attribute("aria-pressed") == "true"
    pagina.locator(".ver").first.press("Enter")
    assert pagina.locator(".ver").first.get_attribute("aria-pressed") == "false"
    pagina.locator(".opciones a").first.focus()
    for _ in range(4):
        assert pagina.evaluate("document.activeElement.matches('.opciones a:focus-visible')")
        pagina.keyboard.press("Tab")
    informe["errores"] = errores
    pagina.close()
    return informe


if __name__ == "__main__":
    DESTINO.mkdir(exist_ok=True)
    subprocess.run(["node","-e",COMPILAR], cwd=MODULOS.parent, check=True)
    with ThreadingHTTPServer(("127.0.0.1",0), partial(Servidor,directory=str(RAIZ/"public"))) as servidor:
        Thread(target=servidor.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            chrome = pw.chromium.launch(executable_path=CHROME)
            resultado = {}
            for idioma in ["es", "en"]:
                for ancho, alto in TAMANOS:
                    dato = probar(chrome, f"http://127.0.0.1:{servidor.server_port}/", ancho, alto, idioma)
                    print(idioma, ancho, dato if ancho == 1440 else dato["infracciones"], flush=True)
                    resultado[f"{idioma}-{ancho}"] = dato
                    guardar(DESTINO / "accesibilidad.json",resultado)
            chrome.close()
        servidor.shutdown()
