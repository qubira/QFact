import PDFDocument from "pdfkit";
import QRCode from "qrcode";

const MARGEN = 40;
const TINTA = "#1f1a24";
const GRIS = "#6b6472";
const LINEA = "#d9d4de";
const FONDO = "#f4f1f6";
const ALTO_QR = 92;
// Espacio que la numeración de páginas ocupa al pie.
const PIE = 24;

export interface Columna {
  titulo: string;
  ancho: number;
  derecha?: boolean;
}

export interface EmisorImpreso {
  ruc: string;
  razonSocial: string;
  nombreComercial?: string | null;
  direccion?: string;
}

// Hoja A4 que se llena de arriba hacia abajo. Cada bloque mide su alto real
// antes de dibujarse y pasa de página si no entra, así un texto largo nunca se
// monta sobre lo que sigue ni sobre el QR.
export class Lienzo {
  private readonly doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGEN, left: MARGEN, right: MARGEN, bottom: 0 },
    bufferPages: true,
  });
  private readonly x = MARGEN;
  readonly ancho = this.doc.page.width - MARGEN * 2;
  private readonly limite = this.doc.page.height - MARGEN - PIE;
  private y = MARGEN;

  private reservar(alto: number): boolean {
    if (this.y + alto <= this.limite) return false;
    this.doc.addPage();
    this.y = MARGEN;
    return true;
  }

  espacio(alto: number) {
    this.y += alto;
  }

  encabezado(emisor: EmisorImpreso, documento: string, numero: string, lineas: string[] = []) {
    const { doc, x } = this;
    const anchoCaja = 210;
    const anchoEmisor = this.ancho - anchoCaja - 24;
    const xCaja = x + this.ancho - anchoCaja;

    doc.fillColor(TINTA).font("Helvetica-Bold").fontSize(14).text(emisor.razonSocial, x, this.y, { width: anchoEmisor });
    doc.font("Helvetica").fontSize(9).fillColor(GRIS);
    for (const linea of [emisor.nombreComercial, emisor.direccion, ...lineas]) {
      if (linea) doc.text(linea, x, doc.y + 2, { width: anchoEmisor });
    }
    const finEmisor = doc.y;

    const opciones = { width: anchoCaja - 20, align: "center" as const };
    doc.font("Helvetica-Bold").fontSize(11);
    const altoCaja = 58 + doc.heightOfString(documento, opciones);
    doc.roundedRect(xCaja, this.y, anchoCaja, altoCaja, 4).lineWidth(1).strokeColor(TINTA).stroke();
    doc.fillColor(TINTA).text(`RUC ${emisor.ruc}`, xCaja + 10, this.y + 12, opciones);
    doc.text(documento, xCaja + 10, doc.y + 5, opciones);
    doc.fontSize(13).text(numero, xCaja + 10, doc.y + 5, opciones);

    this.y = Math.max(finEmisor, this.y + altoCaja) + 18;
  }

  // Pares etiqueta/valor en dos columnas; el alto de cada fila lo pone el valor más largo.
  datos(pares: Array<[etiqueta: string, valor: string] | null>, columnas = 2) {
    const { doc } = this;
    const visibles = pares.filter((p) => p !== null);
    const separacion = 20;
    const ancho = (this.ancho - separacion * (columnas - 1)) / columnas;

    for (let i = 0; i < visibles.length; i += columnas) {
      const fila = visibles.slice(i, i + columnas);
      doc.font("Helvetica").fontSize(9);
      const alto = Math.max(...fila.map(([, valor]) => doc.heightOfString(valor || "-", { width: ancho })));
      this.reservar(alto + 20);
      fila.forEach(([etiqueta, valor], j) => {
        const x = this.x + j * (ancho + separacion);
        doc.fontSize(7.5).fillColor(GRIS).text(etiqueta, x, this.y, { width: ancho });
        doc.fontSize(9).fillColor(TINTA).text(valor || "-", x, this.y + 10, { width: ancho });
      });
      this.y += alto + 18;
    }
  }

  tabla(columnas: Columna[], filas: string[][]) {
    const { doc } = this;
    const relleno = 6;
    const celda = (texto: string, x: number, y: number, col: Columna) =>
      doc.text(texto, x + relleno, y, { width: col.ancho - relleno * 2, align: col.derecha ? "right" : "left" });
    const cabecera = () => {
      doc.rect(this.x, this.y, this.ancho, 18).fill(FONDO);
      doc.font("Helvetica-Bold").fontSize(8).fillColor(TINTA);
      let x = this.x;
      for (const col of columnas) {
        celda(col.titulo, x, this.y + 5, col);
        x += col.ancho;
      }
      this.y += 18;
      doc.font("Helvetica").fontSize(8.5);
    };

    this.reservar(50);
    cabecera();
    for (const fila of filas) {
      const alto =
        Math.max(...fila.map((t, i) => doc.heightOfString(t, { width: columnas[i].ancho - relleno * 2 }))) + 10;
      if (this.reservar(alto)) cabecera();
      let x = this.x;
      fila.forEach((texto, i) => {
        celda(texto, x, this.y + 5, columnas[i]);
        x += columnas[i].ancho;
      });
      this.y += alto;
      doc.moveTo(this.x, this.y).lineTo(this.x + this.ancho, this.y).lineWidth(0.5).strokeColor(LINEA).stroke();
    }
    this.y += 12;
  }

  // Los totales van juntos: no se parten entre dos páginas. El último se destaca.
  totales(filas: Array<[etiqueta: string, valor: string]>) {
    const { doc } = this;
    this.reservar(filas.length * 15 + 8);
    const ancho = 230;
    const x = this.x + this.ancho - ancho - 6;
    filas.forEach(([etiqueta, valor], i) => {
      const ultimo = i === filas.length - 1;
      doc.font(ultimo ? "Helvetica-Bold" : "Helvetica").fontSize(ultimo ? 11 : 9).fillColor(TINTA);
      doc.text(etiqueta, x, this.y, { width: ancho / 2 });
      doc.text(valor, x + ancho / 2, this.y, { width: ancho / 2, align: "right" });
      this.y += 15;
    });
    this.y += 8;
  }

  parrafo(texto: string, negrita = false) {
    const { doc } = this;
    doc.font(negrita ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
    const alto = doc.heightOfString(texto, { width: this.ancho });
    this.reservar(alto + 5);
    doc.fillColor(TINTA).text(texto, this.x, this.y, { width: this.ancho });
    this.y += alto + 5;
  }

  async terminar(contenidoQr: string, leyenda: string, hashDigest: string): Promise<Buffer> {
    const { doc } = this;
    const qr = await QRCode.toBuffer(contenidoQr, { type: "png", width: 280, margin: 0 });

    this.espacio(10);
    this.reservar(ALTO_QR);
    const y = this.limite - ALTO_QR;
    doc.image(qr, this.x, y, { width: ALTO_QR });
    const opciones = { width: this.ancho - ALTO_QR - 14 };
    doc.font("Helvetica").fontSize(8).fillColor(GRIS).text(leyenda, this.x + ALTO_QR + 14, y + 4, opciones);
    doc.text("Consulta su validez en https://www.sunat.gob.pe", doc.x, doc.y + 3, opciones);
    doc.text(`Hash: ${hashDigest}`, doc.x, doc.y + 3, opciones);

    const { count } = doc.bufferedPageRange();
    if (count > 1) {
      for (let i = 0; i < count; i++) {
        doc.switchToPage(i);
        doc.font("Helvetica").fontSize(8).fillColor(GRIS).text(`Página ${i + 1} de ${count}`, this.x, doc.page.height - MARGEN, {
          width: this.ancho,
          align: "right",
          lineBreak: false,
        });
      }
    }

    return new Promise((resolve, reject) => {
      const partes: Buffer[] = [];
      doc.on("data", (parte: Buffer) => partes.push(parte));
      doc.on("end", () => resolve(Buffer.concat(partes)));
      doc.on("error", reject);
      doc.end();
    });
  }
}
