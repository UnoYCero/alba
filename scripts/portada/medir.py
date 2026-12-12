"""Capturas y mediciones de la portada local con Chrome, Playwright, axe y Lighthouse."""
import argparse
import io
import json
import os
import statistics
import subprocess
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
CHROME = os.environ.get("CHROME_PATH", "C:/Program Files/Google/Chrome/Application/chrome.exe")
MODULOS = Path(os.environ.get("MODULOS_AUDITORIA", RAIZ / "node_modules")).resolve()
TAMANOS = [(1440, 900), (1024, 768), (390, 844), (360, 800)]


class Servidor(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def guardar(ruta, datos):
    ruta.write_text(json.dumps(datos, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def medir_lighthouse(url, carpeta):
    datos = {}
    with TemporaryDirectory() as temporal, sync_playwright() as pw:
        with socket.socket() as reserva:
            reserva.bind(("127.0.0.1", 0))
            puerto = reserva.getsockname()[1]
        navegador = pw.chromium.launch(executable_path=CHROME, args=[f"--remote-debugging-port={puerto}"])
        archivo = Path(temporal) / "informe.json"
        for modo in ["movil", "escritorio"]:
            corridas = []
            for _ in range(3):
                comando = ["node", str(MODULOS / "lighthouse/cli/index.js"), url, "--quiet",
                           f"--port={puerto}", "--output=json",
                           f"--output-path={archivo}", "--only-categories=performance,accessibility,best-practices,seo"]
                if modo == "escritorio":
                    comando.append("--preset=desktop")
                subprocess.run(comando, check=True, timeout=300)
                informe = json.loads(archivo.read_text(encoding="utf-8"))
                valores = {k: round(v["score"] * 100) for k, v in informe["categories"].items()}
                for clave in ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
                              "cumulative-layout-shift", "total-byte-weight"]:
                    valores[clave] = round(informe["audits"][clave]["numericValue"], 4)
                corridas.append(valores)
                print(modo, valores, flush=True)
                datos[modo] = {"version": informe["lighthouseVersion"], "corridas": corridas,
                               "mediana": statistics.median(x["performance"] for x in corridas)}
                guardar(carpeta / "lighthouse.json", datos)
        navegador.close()


def capturas(url, carpeta, quieta):
    resumen = {}
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=CHROME)
        for ancho, alto in TAMANOS:
            pagina = navegador.new_page(viewport={"width": ancho, "height": alto},
                                        reduced_motion="reduce" if quieta else "no-preference")
            pagina.goto(url, wait_until="load")
            pagina.evaluate("document.fonts.ready")
            if quieta:
                pagina.evaluate("""async () => {
                    await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))
                }""")
            else:
                pagina.wait_for_timeout(3600)
            pagina.add_script_tag(path=str(MODULOS / "axe-core/axe.min.js"))
            resultado = pagina.evaluate("""async () => {
                const informe = await axe.run(document, {runOnly: {type:'tag',
                    values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
                return {
                    axe: axe.version, chrome: navigator.userAgent, ancho: innerWidth, alto: innerHeight,
                    anchoDocumento: document.documentElement.scrollWidth,
                    altoDocumento: document.documentElement.scrollHeight,
                    reglasSuperadas: informe.passes.length,
                    pendientes: informe.incomplete.map(x=>x.id),
                    infracciones: informe.violations.map(x=>({regla:x.id, impacto:x.impact,
                        elementos:x.nodes.map(n=>n.target)}))
                };
            }""")
            resumen[ancho] = resultado
            print(ancho, resultado["altoDocumento"], len(resultado["infracciones"]), flush=True)
            imagen = Image.open(io.BytesIO(pagina.screenshot(full_page=quieta)))
            imagen.save(carpeta / f"portada-{ancho}.webp", quality=85)
            pagina.close()
        navegador.close()
    guardar(carpeta / "axe.json", resumen)


if __name__ == "__main__":
    opciones = argparse.ArgumentParser()
    opciones.add_argument("fase", choices=["linea-base", "quieta", "revision"])
    opciones.add_argument("--solo-lighthouse", action="store_true")
    args = opciones.parse_args()
    destino = RAIZ / "docs/portada-nueva" / args.fase
    destino.mkdir(exist_ok=True, parents=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Servidor, directory=str(RAIZ / "public"))) as servidor:
        Thread(target=servidor.serve_forever, daemon=True).start()
        inicio = f"http://127.0.0.1:{servidor.server_port}/"
        if not args.solo_lighthouse:
            capturas(inicio, destino, args.fase == "quieta")
        if args.fase != "quieta":
            medir_lighthouse(inicio, destino)
        servidor.shutdown()
