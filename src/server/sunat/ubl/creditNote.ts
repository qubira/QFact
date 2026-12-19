import { create } from "xmlbuilder2";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import type { ComprobanteXmlInput } from "./types";
import {
  NAMESPACES_COMUNES,
  discrepancyResponseYReferencia,
  extensionesUbl,
  firmaPlaceholder,
  formatearMonto,
  idDocumento,
  legalMonetaryTotal,
  notasLeyendaDocumento,
  partyCustomer,
  partySupplier,
  pricingLine,
  taxTotalDocumento,
  taxTotalItem,
} from "./comun";
import { montoEnLetras } from "./montoEnLetras";

function creditNoteLine(moneda: string, item: ComprobanteXmlInput["items"][number]) {
  const { pricingReference, price } = pricingLine(moneda, item);
  return {
    "cbc:ID": item.numeroItem,
    "cbc:CreditedQuantity": { "@unitCode": item.unidadMedida, "#": item.cantidad },
    "cbc:LineExtensionAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorVenta) },
    ...pricingReference,
    ...taxTotalItem(moneda, item),
    "cac:Item": { "cbc:Description": item.descripcion },
    ...price,
  };
}

export function construirXmlCreditNote(data: ComprobanteXmlInput): string {
  const doc = {
    CreditNote: {
      "@xmlns": "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2",
      ...NAMESPACES_COMUNES,
      ...extensionesUbl(),
      "cbc:UBLVersionID": "2.1",
      "cbc:CustomizationID": "2.0",
      "cbc:ID": idDocumento(data.serie, data.correlativo),
      "cbc:IssueDate": formatearFechaPeru(data.fechaEmision),
      ...notasLeyendaDocumento(montoEnLetras(Number(data.total), data.moneda), data.total, data.items),
      "cbc:DocumentCurrencyCode": data.moneda,
      ...discrepancyResponseYReferencia(data),
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      ...partySupplier(data.emisor),
      ...partyCustomer(data.cliente),
      ...taxTotalDocumento(data.moneda, data.igv, data.items),
      ...legalMonetaryTotal(data.moneda, data.subtotal, data.total),
      "cac:CreditNoteLine": data.items.map((item) => creditNoteLine(data.moneda, item)),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
