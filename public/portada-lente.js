// Coordenadas normalizadas de la zona visible de cada foto, incluida su posición de recorte.
export async function prepararLente(img, ingles) {
  const archivo = img.src.split("/").pop().replace(".webp", ".json");
  const respuesta = await fetch(new URL("assets/portada/lente/" + archivo, import.meta.url));
  if (!respuesta.ok) return;
  const zonas = await respuesta.json();
  await img.decode();
  const marco = document.createElement("div");
  marco.className = "visor";
  const capa = document.createElement("div");
  capa.className = "detecciones";
  capa.setAttribute("aria-hidden", "true");
  const copia = img.cloneNode();
  copia.alt = "";
  copia.loading = "eager";
  capa.append(copia);
  const rotulo = document.createElement("small");
  rotulo.className = "ilustracion";
  rotulo.textContent = ingles ? "Illustration" : "Ilustración";
  rotulo.setAttribute("aria-hidden", "true");
  for (const { x, y, ancho, alto, es, en } of zonas) {
    const marca = document.createElement("div");
    marca.className = "zona";
    marca.textContent = ingles ? en : es;
    Object.assign(marca.style, { left: x + "%", top: y + "%", width: ancho + "%", height: alto + "%" });
    capa.append(marca);
  }
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "ver";
  boton.textContent = ingles ? "See through Alba’s eyes" : "Ver como Alba";
  boton.setAttribute("aria-label", boton.textContent + " · " + img.alt);
  boton.setAttribute("aria-pressed", "false");
  boton.addEventListener("click", () => {
    marco.classList.remove("mirando");
    boton.setAttribute("aria-pressed", String(marco.classList.toggle("completa")));
  });
  marco.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const caja = marco.getBoundingClientRect();
    marco.style.setProperty("--x", (e.clientX - caja.left) + "px");
    marco.style.setProperty("--y", (e.clientY - caja.top) + "px");
    marco.classList.add("mirando");
  });
  marco.addEventListener("pointerleave", () => marco.classList.remove("mirando"));
  const contenedor = document.createElement("div");
  contenedor.className = "foto-alba";
  img.replaceWith(contenedor);
  marco.append(img, capa, rotulo);
  contenedor.append(marco, boton);
}
