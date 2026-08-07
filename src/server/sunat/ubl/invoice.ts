import { create } from "xmlbuilder2";
import { formatearFechaPeru, formatearHoraPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import type { ComprobanteXmlInput } from "./types";
import {
  NAMESPACES_COMUNES,
  extensionesUbl,
  firmaPlaceholder,
  formatearMonto,
  idDocumento,
  legalMonetaryTotal,
  partyCustomer,
  partySupplier,
  paymentTermsContado,
  taxTotalDocumento,
  taxTotalItem,
} from "./comun";
import { montoEnLetras } from "./montoEnLetras";

function invoiceLine(moneda: string, item: ComprobanteXmlInput["items"][number]) {
  return {
    "cbc:ID": item.numeroItem,
    "cbc:InvoicedQuantity": { "@unitCode": item.unidadMedida, "#": item.cantidad },
    "cbc:LineExtensionAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorVenta) },
    "cac:PricingReference": {
      "cac:AlternativeConditionPrice": {
        "cbc:PriceAmount": { "@currencyID": moneda, "#": formatearMonto(item.precioUnitario) },
        "cbc:PriceTypeCode": "01",
      },
    },
    ...taxTotalItem(moneda, item),
    "cac:Item": {
      ...(item.codigoProducto
        ? {
            "cac:SellersItemIdentification": { "cbc:ID": item.codigoProducto },
          }
        : {}),
      "cbc:Description": item.descripcion,
    },
    "cac:Price": {
      "cbc:PriceAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorUnitario) },
    },
  };
}

// Factura y Boleta comparten el esquema UBL Invoice-2; solo cambia
// InvoiceTypeCode (catálogo 01: 01 factura, 03 boleta).
export function construirXmlInvoice(data: ComprobanteXmlInput): string {
  const tipoDocumentoCodigo = CODIGO_TIPO_DOCUMENTO[data.tipoComprobante];

  const doc = {
    Invoice: {
      "@xmlns": "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
      ...NAMESPACES_COMUNES,
      ...extensionesUbl(),
      "cbc:UBLVersionID": "2.1",
      "cbc:CustomizationID": "2.0",
      "cbc:ID": idDocumento(data.serie, data.correlativo),
      "cbc:IssueDate": formatearFechaPeru(data.fechaEmision),
      "cbc:IssueTime": formatearHoraPeru(data.fechaEmision),
      "cbc:InvoiceTypeCode": {
        "@listID": "0101",
        "@listAgencyName": "PE:SUNAT",
        "@listName": "Tipo de Documento",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01",
        "#": tipoDocumentoCodigo,
      },
      "cbc:Note": {
        "@languageLocaleID": "1000",
        "#": montoEnLetras(Number(data.total), data.moneda),
      },
      "cbc:DocumentCurrencyCode": data.moneda,
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      ...partySupplier(data.emisor),
      ...partyCustomer(data.cliente),
      ...paymentTermsContado(),
      ...taxTotalDocumento(data.moneda, data.subtotal, data.igv, data.items[0].tipoAfectacionIgv),
      ...legalMonetaryTotal(data.moneda, data.subtotal, data.total),
      "cac:InvoiceLine": data.items.map((item) => invoiceLine(data.moneda, item)),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
