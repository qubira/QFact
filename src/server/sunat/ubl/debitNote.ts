import { create } from "xmlbuilder2";
import type { ComprobanteXmlInput } from "./types";
import {
  NAMESPACES_COMUNES,
  discrepancyResponseYReferencia,
  extensionesUbl,
  firmaPlaceholder,
  formatearMonto,
  idDocumento,
  legalMonetaryTotal,
  partyCustomer,
  partySupplier,
  taxTotalDocumento,
  taxTotalItem,
} from "./comun";
import { montoEnLetras } from "./montoEnLetras";

function debitNoteLine(moneda: string, item: ComprobanteXmlInput["items"][number]) {
  return {
    "cbc:ID": item.numeroItem,
    "cbc:DebitedQuantity": { "@unitCode": item.unidadMedida, "#": item.cantidad },
    "cbc:LineExtensionAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorVenta) },
    ...taxTotalItem(moneda, item),
    "cac:Item": { "cbc:Description": item.descripcion },
    "cac:Price": {
      "cbc:PriceAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorUnitario) },
    },
  };
}

export function construirXmlDebitNote(data: ComprobanteXmlInput): string {
  const doc = {
    DebitNote: {
      "@xmlns": "urn:oasis:names:specification:ubl:schema:xsd:DebitNote-2",
      ...NAMESPACES_COMUNES,
      ...extensionesUbl(),
      "cbc:UBLVersionID": "2.1",
      "cbc:CustomizationID": "2.0",
      "cbc:ID": idDocumento(data.serie, data.correlativo),
      "cbc:IssueDate": data.fechaEmision.toISOString().slice(0, 10),
      "cbc:Note": {
        "@languageLocaleID": "1000",
        "#": montoEnLetras(Number(data.total), data.moneda),
      },
      "cbc:DocumentCurrencyCode": data.moneda,
      ...discrepancyResponseYReferencia(data),
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      ...partySupplier(data.emisor),
      ...partyCustomer(data.cliente),
      ...taxTotalDocumento(data.moneda, data.subtotal, data.igv, data.items[0].tipoAfectacionIgv),
      ...legalMonetaryTotal(data.moneda, data.subtotal, data.total),
      "cac:DebitNoteLine": data.items.map((item) => debitNoteLine(data.moneda, item)),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
