import { TipoComprobante } from "@/generated/prisma/client";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { esOperacionGratuita, obtenerTributoPorAfectacion } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import type { ComprobanteXmlInput, CuotaPago } from "./types";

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
export function formatearMonto(valor: string | number): string {
  return Number(valor).toFixed(2);
}

// Precio o valor unitario: mínimo 2 decimales, pero conserva el tercero que
// guarda la base. Con 2 fijos, 100 × 0.125 viajaba como 100 × 0.13 y no
// cuadraba con el importe de la línea.
export function formatearPrecioUnitario(valor: string | number): string {
  return Number(valor).toFixed(3).replace(/0$/, "");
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
// Beta, error 3244). Soporta "Contado" y "Credito" con cuotas (Cuota001, ...).
export function paymentTerms(moneda: string, condicionPago?: "Contado" | "Credito", cuotas?: CuotaPago[]) {
  if (condicionPago === "Credito" && cuotas && cuotas.length > 0) {
    const montoTotalCredito = cuotas.reduce((acc, c) => acc + Number(c.monto), 0);
    return {
      "cac:PaymentTerms": [
        {
          "cbc:ID": "FormaPago",
          "cbc:PaymentMeansID": "Credito",
          "cbc:Amount": { "@currencyID": moneda, "#": formatearMonto(montoTotalCredito) },
        },
        ...cuotas.map((cuota, idx) => ({
          "cbc:ID": "FormaPago",
          "cbc:PaymentMeansID": `Cuota${String(idx + 1).padStart(3, "0")}`,
          "cbc:Amount": { "@currencyID": moneda, "#": formatearMonto(cuota.monto) },
          "cbc:PaymentDueDate": cuota.fechaVencimiento,
        })),
      ],
    };
  }

  return {
    "cac:PaymentTerms": {
      "cbc:ID": "FormaPago",
      "cbc:PaymentMeansID": "Contado",
    },
  };
}

export function paymentTermsContado() {
  return paymentTerms("PEN", "Contado");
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

// SUNAT exige cbc:TaxExemptionReasonCode (código catálogo 07) en TODA
// TaxCategory, gravada o no — confirmado contra rechazo real en Beta (Fault 2371).
// Además cada afectación lleva su código de tributo oficial del Catálogo 05:
// 1000 IGV (VAT), 9997 EXO (VAT), 9998 INA (FRE), 9995 EXP (FRE), 9996 GRA (FRE).
function taxCategoryIgv(codigoTipoAfectacion: string) {
  const tributo = obtenerTributoPorAfectacion(codigoTipoAfectacion);
  return {
    "cac:TaxCategory": {
      "cbc:Percent": String(tributo.porcentajeIgv),
      "cbc:TaxExemptionReasonCode": codigoTipoAfectacion,
      "cac:TaxScheme": {
        "cbc:ID": tributo.codigoTributo,
        "cbc:Name": tributo.nombreTributo,
        "cbc:TaxTypeCode": tributo.codigoInternacional,
      },
    },
  };
}

// cac:TaxTotal a nivel de documento — soporta comprobantes con una sola
// afectación o mixtos (ej. gravado + exonerado + inafecto + gratuito en el
// mismo documento), emitiendo un cac:TaxSubtotal por categoría del Catálogo 05.
export function taxTotalDocumento(
  moneda: string,
  igvDocumento: string,
  items: ComprobanteXmlInput["items"],
) {
  const grupos = new Map<
    string,
    {
      codigoAfectacionRepresentativo: string;
      baseImponible: number;
      montoImpuesto: number;
    }
  >();

  for (const item of items) {
    const tributo = obtenerTributoPorAfectacion(item.tipoAfectacionIgv);
    const actual = grupos.get(tributo.codigoTributo) ?? {
      codigoAfectacionRepresentativo: item.tipoAfectacionIgv,
      baseImponible: 0,
      montoImpuesto: 0,
    };
    actual.baseImponible += Number(item.valorVenta);
    actual.montoImpuesto += Number(item.igv);
    grupos.set(tributo.codigoTributo, actual);
  }

  const subtotales = Array.from(grupos.values()).map((grupo) => ({
    "cbc:TaxableAmount": { "@currencyID": moneda, "#": formatearMonto(grupo.baseImponible) },
    "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(grupo.montoImpuesto) },
    ...taxCategoryIgv(grupo.codigoAfectacionRepresentativo),
  }));

  return {
    "cac:TaxTotal": {
      "cbc:TaxAmount": { "@currencyID": moneda, "#": formatearMonto(igvDocumento) },
      "cac:TaxSubtotal": subtotales.length === 1 ? subtotales[0] : subtotales,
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

// Precio referencial para la línea:
// - Onerosas: PriceTypeCode "01" (Precio unitario con IGV) y cac:Price = valorUnitario
// - Gratuitas: PriceTypeCode "02" (Valor referencial unitario) y cac:Price = 0.00
export function pricingLine(moneda: string, item: ComprobanteXmlInput["items"][number]) {
  const gratuita = esOperacionGratuita(item.tipoAfectacionIgv);
  return {
    pricingReference: {
      "cac:PricingReference": {
        "cac:AlternativeConditionPrice": {
          "cbc:PriceAmount": {
            "@currencyID": moneda,
            "#": formatearPrecioUnitario(gratuita ? item.valorUnitario : item.precioUnitario),
          },
          "cbc:PriceTypeCode": gratuita ? "02" : "01",
        },
      },
    },
    price: {
      "cac:Price": {
        "cbc:PriceAmount": {
          "@currencyID": moneda,
          "#": formatearPrecioUnitario(gratuita ? "0" : item.valorUnitario),
        },
      },
    },
  };
}

// Leyendas del documento (Catálogo 52): siempre 1000 (monto en letras) y si el
// comprobante es 100% gratuito, agrega 1002 (transferencia gratuita).
export function notasLeyendaDocumento(
  montoEnLetrasTexto: string,
  total: string,
  items: ComprobanteXmlInput["items"],
) {
  const tieneGratuitas = items.some((i) => esOperacionGratuita(i.tipoAfectacionIgv));
  const esTotalCero = Number(total) === 0;

  if (tieneGratuitas && esTotalCero) {
    return {
      "cbc:Note": [
        { "@languageLocaleID": "1000", "#": montoEnLetrasTexto },
        { "@languageLocaleID": "1002", "#": "TRANSFERENCIA GRATUITA DE UN BIEN Y/O SERVICIO PRESTADO GRATUITAMENTE" },
      ],
    };
  }

  return {
    "cbc:Note": {
      "@languageLocaleID": "1000",
      "#": montoEnLetrasTexto,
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
// (cac:RequestedMonetaryTotal) — confirmado por un rechazo real en Beta.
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
