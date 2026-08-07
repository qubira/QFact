import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { unzipPrimerArchivo, zipXml } from "./zip";

describe("zip", () => {
  it("hace round-trip: lo que zipXml comprime, unzipPrimerArchivo lo recupera igual", async () => {
    const xml = "<Invoice><cbc:ID>F001-1</cbc:ID></Invoice>";
    const buffer = await zipXml("F001-1", xml);
    const resultado = await unzipPrimerArchivo(buffer);

    expect(resultado.nombre).toBe("F001-1.xml");
    expect(resultado.contenido).toBe(xml);
  });

  // Regresión del bug real encontrado contra SUNAT Beta: el CDR viene con una
  // entrada de directorio (ej. "dummy/") ANTES del XML real dentro del zip.
  // Object.keys(zip.files)[0] agarraba esa carpeta vacía en vez del archivo.
  it("ignora una entrada de directorio que aparece antes del archivo real (bug real del CDR de SUNAT)", async () => {
    const zip = new JSZip();
    zip.folder("dummy"); // entrada de directorio, sin contenido, listada primero
    zip.file("R-20123456789-01-F001-1.xml", "<ApplicationResponse>CDR</ApplicationResponse>");
    const buffer = await zip.generateAsync({ type: "nodebuffer" });

    const resultado = await unzipPrimerArchivo(buffer);

    expect(resultado.nombre).toBe("R-20123456789-01-F001-1.xml");
    expect(resultado.contenido).toBe("<ApplicationResponse>CDR</ApplicationResponse>");
  });

  it("lanza un error legible si el zip no contiene ningún archivo real", async () => {
    const zip = new JSZip();
    zip.folder("solo-carpeta-vacia");
    const buffer = await zip.generateAsync({ type: "nodebuffer" });

    await expect(unzipPrimerArchivo(buffer)).rejects.toThrow(/no contiene ningún archivo/);
  });
});
