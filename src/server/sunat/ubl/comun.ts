import { TipoComprobante } from "@/generated/prisma/client";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { esOperacionGravada } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import type { ComprobanteXmlInput } from "./types";

// Namespaces compartidos por Invoice / CreditNote / DebitNote. El namespace
// por defecto (sin prefijo) lo agrega cada builder porque cambia según el
// tipo de documento (Invoice-2, CreditNote-2, DebitNote-2).
export const NAMESPACES_COMUNES = {
  "@xmlns:cac": "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  "@xmlns:cbc": "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
  "@xmlns:ds": "http://www.w3.org/2000/09/xmldsig#",
  "@xmlns:ext": "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
  "@xmlns:qdt": "urn:oasis:names:specification:ubl:schema:xsd:QualifiedDatatypes-2",
  "@xmlns:sac": "urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1",
  "@xmlns:udt": "urn:un:unece:uncefact:data:specification:UnqualifiedDataTypes-2",
  "@xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
};

export function idDocumento(serie: string, correlativo: number): string {
  return `${serie}-${correlativo}`;
}

// Nombre de archivo esperado por SEE-SFS: RUC-tipoDoc-serie-correlativo
export function nombreArchivo(
  ruc: string,
  tipoComprobante: TipoComprobante,
  serie: string,
  correlativo: number,
): string {
  return `${ruc}-${CODIGO_TIPO_DOCUMENTO[tipoComprobante]}-${serie}-${correlativo}`;
}

// Los importes con currencyID se formatean siempre a 2 decimales. Cantidad y
// valor unitario se dejan tal cual llegan (ya vienen normalizados desde
// Prisma.Decimal#toString(), sin ceros de más).
export function formatearMonto(valor: string): string {
  return Number(valor).toFixed(2);
}

// Placeholder para la firma digital — el módulo de firma (siguiente paso)
// inserta el nodo ds:Signature real dentro de este ExtensionContent.
export function extensionesUbl() {
  return {
    "ext:UBLExtensions": {
      "ext:UBLExtension": {
        "ext:ExtensionContent": {},
      },
    },
  };
}

export function firmaPlaceholder(ruc: string, razonSocial: string) {
  return {
    "cac:Signature": {
      "cbc:ID": ruc,
      "cac:SignatoryParty": {
        "cac:PartyIdentification": { "cbc:ID": ruc },
        "cac:PartyName": { "cbc:Name": razonSocial },
      },
      "cac:DigitalSignatureAttachment": {
        "cac:ExternalReference": { "cbc:URI": "#SignatureSP" },
      },
    },
  };
}

export function partySupplier(emisor: ComprobanteXmlInput["emisor"]) {
  return {
    "cac:AccountingSupplierParty": {
      "cac:Party": {
        "cac:PartyIdentification": {
          "cbc:ID": {
            "@schemeID": "6",
            "@schemeName": "Documento de Identidad",
            "@schemeAgencyName": "PE:SUNAT",
            "@schemeURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
            "#": emisor.ruc,
          },
        },
        ...(emisor.nombreComercial
          ? { "cac:PartyName": { "cbc:Name": emisor.nombreComercial } }
          : {}),
        "cac:PartyLegalEntity": {
          "cbc:RegistrationName": emisor.razonSocial,
          "cac:RegistrationAddress": {
            "cbc:ID": emisor.ubigeo,
            "cbc:AddressTypeCode": "0000",
            "cac:AddressLine": { "cbc:Line": emisor.direccion },
          },
        },
      },
    },
  };
}

// SUNAT exige indicar la forma de pago en Factura/Boleta (rechazo real en
// Beta, error 3244: "Debe consignar la informacion del tipo de transaccion
// del comprobante (FormaPago)"). Por ahora siempre "Contado" — el schema
// todavía no modela crédito/cuotas (Comprobante no tiene ese campo); cuando
// se necesite vender a crédito hay que agregar condicionPago al modelo y
// generar aquí las cuotas (múltiples cac:PaymentTerms + fechas de vencimiento).
export function paymentTermsContado() {
  return {
    "cac:PaymentTerms": {
      "cbc:ID": "FormaPago",
      "cbc:PaymentMeansID": "Contado",
    },
  };
}

export function partyCustomer(cliente: ComprobanteXmlInput["cliente"]) {
  return {
    "cac:AccountingCustomerParty": {
      "cac:Party": {
        "cac:PartyIdentification": {
          "cbc:ID": {
            "@schemeID": cliente.tipoDoc,
            "@schemeName": "Documento de Identidad",
            "@schemeAgencyName": "PE:SUNAT",
            "@schemeURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
            "#": cliente.numDoc,
          },
        },
        "cac:PartyLegalEntity": {
          "cbc:RegistrationName": cliente.razonSocial,
        },
      },
    },
  };
}

const CODIGO_TAX_SCHEME_IGV = "1000";

// SUNAT exige cbc:TaxExemptionReasonCode (código catálogo 07) en TODA
// TaxCategory, gravada o no — no es exclusivo con Percent. Confirmado contra
// un rechazo real en Beta (SOAP Fault 2371: "no contiene el tag
// cbc:TaxExemptionReasonCode") antes de esta corrección.
function taxCategoryIgv(codigoTipoAfectacion: string) {
  const gravado = esOperacionGravada(codigoTipoAfectacion);
  return {
    "cac:TaxCategory": {
      ...(gravado ? { "cbc:Percent": "18" } : {}),
      "cbc:TaxExemptionReasonCode": codigoTipoAfectacion,
      "cac:TaxScheme": {
        "cbc:ID": CODIGO_TAX_SCHEME_IGV,
        "cbc:Name": "IGV",
        "cbc:TaxTypeCode": gravado ? "VAT" : "FRE",
      },
    },
  };
}

// cac:TaxTotal a nivel de documento (suma de todos los ítems).
//
// NOTA: asume una sola categoría de afectación IGV para todo el comprobante
// (usa el código del primer ítem como representativo). Un comprobante con
// ítems de distinta afectación (ej. gravado + exonerado mezclados) necesita
// un cac:TaxSubtotal por categoría — no soportado todavía, pendiente para
// cuando probemos ese caso en Beta.
export function taxTotalDocumento(
  moneda: string,
  subtotal: string,
  igv: string,
  codigoTipoAfectacionRepresentativo: string,
) {
  return {
    "cac:TaxTotal": {
      "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(igv) },
      "cac:TaxSubtotal": {
        "cbc:TaxableAmount": { "@currencyID": moneda, "#": formatearMonto(subtotal) },
        "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(igv) },
        ...taxCategoryIgv(codigoTipoAfectacionRepresentativo),
      },
    },
  };
}

// cac:TaxTotal a nivel de línea/ítem.
export function taxTotalItem(moneda: string, item: ComprobanteXmlInput["items"][number]) {
  return {
    "cac:TaxTotal": {
      "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(item.igv) },
      "cac:TaxSubtotal": {
        "cbc:TaxableAmount": { "@currencyID": moneda, "#": formatearMonto(item.valorVenta) },
        "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(item.igv) },
        ...taxCategoryIgv(item.tipoAfectacionIgv),
      },
    },
  };
}

// Solo para Nota de Crédito / Nota de Débito: referencia al comprobante que
// afectan (cac:BillingReference) + el motivo (cac:DiscrepancyResponse,
// catálogo 09 o 10 según corresponda).
export function discrepancyResponseYReferencia(data: ComprobanteXmlInput) {
  if (!data.documentoReferencia || !data.motivoCodigo) {
    throw new Error("Las notas de crédito/débito requieren documentoReferencia y motivoCodigo");
  }
  const tipoDocReferenciado = CODIGO_TIPO_DOCUMENTO[data.documentoReferencia.tipoComprobante];
  const idReferenciado = idDocumento(data.documentoReferencia.serie, data.documentoReferencia.correlativo);

  return {
    "cac:DiscrepancyResponse": {
      "cbc:ReferenceID": idReferenciado,
      "cbc:ResponseCode": data.motivoCodigo,
      "cbc:Description": data.motivoDescripcion ?? "",
    },
    "cac:BillingReference": {
      "cac:InvoiceDocumentReference": {
        "cbc:ID": idReferenciado,
        "cbc:DocumentTypeCode": tipoDocReferenciado,
      },
    },
  };
}

// Invoice y CreditNote usan cac:LegalMonetaryTotal, pero el XSD de
// DebitNote-2 exige el mismo contenido bajo un nombre de elemento distinto
// (cac:RequestedMonetaryTotal) — confirmado por un rechazo real en Beta
// (cvc-particle: "found LegalMonetaryTotal, but next item should be
// RequestedMonetaryTotal").
export function legalMonetaryTotal(
  moneda: string,
  subtotal: string,
  total: string,
  nombreElemento: "cac:LegalMonetaryTotal" | "cac:RequestedMonetaryTotal" = "cac:LegalMonetaryTotal",
) {
  return {
    [nombreElemento]: {
      "cbc:LineExtensionAmount": { "@currencyID": moneda, "#": formatearMonto(subtotal) },
      "cbc:TaxInclusiveAmount": { "@currencyID": moneda, "#": formatearMonto(total) },
      "cbc:PayableAmount": { "@currencyID": moneda, "#": formatearMonto(total) },
    },
  };
}
