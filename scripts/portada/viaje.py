"""Comprueba el viaje con aceleración por software y guarda los cuadros reales."""
import io
import sys
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer
from PIL import Image
from playwright.sync_api import sync_playwright
from medir import RAIZ, CHROME, Servidor, TAMANOS

CUADROS = [("ojo", 0), ("iris", .42), ("calle", .80), ("foto", 1.02),
           ("cambio", 1.5), ("modulo", 1.78), ("lentes", 2), ("cocina", 3)]


def ir(pagina, avance):
    pagina.evaluate("""p=>{
      let c=[0,...[...document.querySelectorAll('.capitulo')].map(el=>
        el.offsetTop+el.offsetHeight/2-innerHeight/2-32)];
      let i=Math.min(2,Math.floor(p));
      window.scrollTo(0,c[i]+(p-i)*(c[i+1]-c[i]));
    }""", avance)


def revisar(url, navegador, fase):
    carpeta = RAIZ / "docs/portada-nueva" / fase
    carpeta.mkdir(exist_ok=True)
    for ancho, alto in TAMANOS:
        if fase == "viaje" and ancho not in [1440,390]:
            continue
        pagina = navegador.new_page(viewport={"width":ancho, "height":alto}, has_touch=ancho < 761)
        pagina.on("pageerror", lambda e: print("Error", e))
        pagina.on("console", lambda m: print(m.text) if "quiet" in m.text else None)
        pagina.goto(url)
        pagina.wait_for_selector("body.con-nube", timeout=7000)
        pagina.wait_for_timeout(1700)
        print(ancho, pagina.evaluate("document.documentElement.scrollHeight/innerHeight"), flush=True)
        hoja = Image.new("RGB", (1440, 2 * round(450 * alto / ancho) + 8) if ancho > 760 else (1440, 1600))
        for i, (nombre, p) in enumerate(CUADROS):
            ir(pagina, p)
            pagina.wait_for_timeout(2150 if nombre == "lentes" else (240 if fase == "viaje" else 950))
            assert pagina.locator(".escenario").is_visible(), nombre
            foto = Image.open(io.BytesIO(pagina.screenshot()))
            if nombre not in ["iris","cambio"]:
                foto.save(carpeta / f"{nombre}-{ancho}.webp", quality=87)
            foto.thumbnail((360, 800))
            hoja.paste(foto, (i%4*360, i//4*foto.height))
        hoja.save(RAIZ / f"node_modules/viaje-{ancho}.png")
        pagina.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Servidor,directory=str(RAIZ/"public"))) as servidor:
        Thread(target=servidor.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            chrome = pw.chromium.launch(executable_path=CHROME, args=["--enable-unsafe-swiftshader"])
            revisar(f"http://127.0.0.1:{servidor.server_port}/", chrome, sys.argv[1])
            chrome.close()
        servidor.shutdown()
