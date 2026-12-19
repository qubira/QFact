import { TipoComprobante } from "@/generated/prisma/client";
import { comprobanteXmlSchema, type ComprobanteXmlInput } from "./types";
import { construirXmlInvoice } from "./invoice";
import { construirXmlCreditNote } from "./creditNote";
import { construirXmlDebitNote } from "./debitNote";

export type { ComprobanteXmlInput, CuotaPago } from "./types";
export { nombreArchivo } from "./comun";
export {
  construirIdentificadorBaja,
  construirXmlComunicacionBaja,
  nombreArchivoComunicacionBaja,
  type ComunicacionBajaXmlInput,
} from "./voidedDocuments";

// Punto de entrada del módulo UBL: valida el input y despacha al builder
// correcto según el tipo de comprobante.
export function generarXmlComprobante(input: ComprobanteXmlInput): string {
  const data = comprobanteXmlSchema.parse(input);

  switch (data.tipoComprobante) {
    case TipoComprobante.FACTURA:
    case TipoComprobante.BOLETA:
      return construirXmlInvoice(data);
    case TipoComprobante.NOTA_CREDITO:
      return construirXmlCreditNote(data);
    case TipoComprobante.NOTA_DEBITO:
      return construirXmlDebitNote(data);
    default: {
      const _exhaustive: never = data.tipoComprobante;
      throw new Error(`Tipo de comprobante no soportado: ${_exhaustive}`);
    }
  }
}
