import JSZip from "jszip";

// SEE-SFS espera/devuelve el XML (firmado o CDR) empaquetado en un .zip con
// un único archivo adentro, en base64 dentro del envelope SOAP.

export async function zipXml(nombreArchivo: string, contenidoXml: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(`${nombreArchivo}.xml`, contenidoXml);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export interface ArchivoDescomprimido {
  nombre: string;
  contenido: string;
}

// Descomprime y devuelve el primer archivo *real* del zip. Confirmado contra
// una respuesta real de Beta: el zip del CDR trae una entrada de carpeta
// (ej. "dummy/") antes del XML — hay que ignorar directorios, no basta con
// tomar Object.keys(zip.files)[0].
export async function unzipPrimerArchivo(zipBuffer: Buffer): Promise<ArchivoDescomprimido> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const nombre = Object.keys(zip.files).find((n) => !zip.files[n].dir);
  if (!nombre) {
    throw new Error("El .zip recibido de SUNAT no contiene ningún archivo (solo directorios o vacío)");
  }
  const contenido = await zip.files[nombre].async("string");
  return { nombre, contenido };
}
