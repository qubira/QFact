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
    // Exigido por la guía oficial SUNAT de Nota de Débito (confirmado por un
    // rechazo real en Beta, error 3270 — sin esto SUNAT no puede validar el
    // precio unitario informado contra sus propios cálculos).
    "cac:PricingReference": {
      "cac:AlternativeConditionPrice": {
        "cbc:PriceAmount": { "@currencyID": moneda, "#": formatearMonto(item.precioUnitario) },
        "cbc:PriceTypeCode": "01",
      },
    },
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
      "cbc:IssueDate": formatearFechaPeru(data.fechaEmision),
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
      ...legalMonetaryTotal(data.moneda, data.subtotal, data.total, "cac:RequestedMonetaryTotal"),
      "cac:DebitNoteLine": data.items.map((item) => debitNoteLine(data.moneda, item)),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
