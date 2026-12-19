import { XMLParser } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { TipoComprobante } from "@/generated/prisma/client";
import { construirXmlCreditNote } from "./creditNote";
import { construirXmlDebitNote } from "./debitNote";
import { construirXmlInvoice } from "./invoice";
import type { ComprobanteXmlInput } from "./types";

// parseTagValue: false — nos interesa la estructura, no la coerción de tipos
// que fast-xml-parser haría sobre valores como "01" (código de motivo).
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false });

const emisor = {
  ruc: "10764275981",
  razonSocial: "QUBIRA S.A.C.",
  ubigeo: "150101",
  direccion: "Av. Siempre Viva 123",
};

const cliente = {
  tipoDoc: "6",
  numDoc: "20123456789",
  razonSocial: "Cliente de Prueba S.A.C.",
};

const itemGravado = {
  numeroItem: 1,
  descripcion: "Servicio de prueba",
  unidadMedida: "NIU",
  cantidad: "1",
  valorUnitario: "100",
  valorVenta: "100",
  precioUnitario: "118",
  tipoAfectacionIgv: "10", // Gravado - Operación Onerosa
  igv: "18",
  totalItem: "118",
};

const itemExonerado = {
  ...itemGravado,
  numeroItem: 2,
  tipoAfectacionIgv: "20", // Exonerado - Operación Onerosa
  igv: "0",
  precioUnitario: "100",
  totalItem: "100",
};

function baseFactura(overrides: Partial<ComprobanteXmlInput> = {}): ComprobanteXmlInput {
  return {
    tipoComprobante: TipoComprobante.FACTURA,
    serie: "F001",
    correlativo: 1,
    fechaEmision: new Date("2026-08-07T15:00:00Z"),
    moneda: "PEN",
    emisor,
    cliente,
    items: [itemGravado],
    subtotal: "100",
    igv: "18",
    total: "118",
    ...overrides,
  };
}

function baseNota(tipo: Extract<TipoComprobante, "NOTA_CREDITO" | "NOTA_DEBITO">): ComprobanteXmlInput {
  return {
    tipoComprobante: tipo,
    serie: tipo === TipoComprobante.NOTA_CREDITO ? "FC01" : "FD01",
    correlativo: 1,
    fechaEmision: new Date("2026-08-07T15:00:00Z"),
    moneda: "PEN",
    emisor,
    cliente,
    items: [itemGravado],
    subtotal: "100",
    igv: "18",
    total: "118",
    documentoReferencia: { tipoComprobante: TipoComprobante.FACTURA, serie: "F001", correlativo: 1 },
    motivoCodigo: "01",
    motivoDescripcion: "Anulación de la operación",
  };
}

describe("construirXmlInvoice — regresión de bugs reales de SUNAT Beta", () => {
  // Error 2371: SUNAT exige cbc:TaxExemptionReasonCode en TODA TaxCategory,
  // no solo en operaciones exoneradas.
  it("incluye TaxExemptionReasonCode tanto en ítems gravados como exonerados", () => {
    const xml = construirXmlInvoice(baseFactura({ items: [itemGravado, itemExonerado] }));
    const json = parser.parse(xml);
    const lineas = json.Invoice["cac:InvoiceLine"];

    for (const linea of lineas) {
      const taxCategory = linea["cac:TaxTotal"]["cac:TaxSubtotal"]["cac:TaxCategory"];
      expect(taxCategory["cbc:TaxExemptionReasonCode"]).toBeDefined();
    }
    const taxSubtotalsDocumento = json.Invoice["cac:TaxTotal"]["cac:TaxSubtotal"];
    expect(Array.isArray(taxSubtotalsDocumento)).toBe(true);
    expect(taxSubtotalsDocumento).toHaveLength(2);
    expect(taxSubtotalsDocumento[0]["cac:TaxCategory"]["cac:TaxScheme"]["cbc:ID"]).toBe("1000");
    expect(taxSubtotalsDocumento[1]["cac:TaxCategory"]["cac:TaxScheme"]["cbc:ID"]).toBe("9997");
    expect(taxSubtotalsDocumento[1]["cac:TaxCategory"]["cac:TaxScheme"]["cbc:Name"]).toBe("EXO");
  });

  it("soporta forma de pago a Crédito con cuotas (Cuota001, Cuota002)", () => {
    const xml = construirXmlInvoice(
      baseFactura({
        condicionPago: "Credito",
        cuotas: [
          { monto: "59.00", fechaVencimiento: "2026-09-07" },
          { monto: "59.00", fechaVencimiento: "2026-10-07" },
        ],
      }),
    );
    const json = parser.parse(xml);
    const paymentTerms = json.Invoice["cac:PaymentTerms"];

    expect(Array.isArray(paymentTerms)).toBe(true);
    expect(paymentTerms).toHaveLength(3);
    expect(paymentTerms[0]["cbc:PaymentMeansID"]).toBe("Credito");
    expect(paymentTerms[0]["cbc:Amount"]["#text"]).toBe("118.00");
    expect(paymentTerms[1]["cbc:PaymentMeansID"]).toBe("Cuota001");
    expect(paymentTerms[1]["cbc:PaymentDueDate"]).toBe("2026-09-07");
    expect(paymentTerms[2]["cbc:PaymentMeansID"]).toBe("Cuota002");
  });

  it("emite leyenda 1002 y PriceTypeCode 02 en comprobante 100% gratuito", () => {
    const itemGratuito = {
      ...itemGravado,
      tipoAfectacionIgv: "21",
      igv: "0",
      precioUnitario: "100",
      totalItem: "0",
    };
    const xml = construirXmlInvoice(
      baseFactura({
        items: [itemGratuito],
        subtotal: "0",
        igv: "0",
        total: "0",
      }),
    );
    const json = parser.parse(xml);
    const notas = json.Invoice["cbc:Note"];
    expect(Array.isArray(notas)).toBe(true);
    expect(notas.some((n: { "@languageLocaleID": string }) => n["@languageLocaleID"] === "1002")).toBe(true);

    const linea = json.Invoice["cac:InvoiceLine"];
    expect(linea["cac:PricingReference"]["cac:AlternativeConditionPrice"]["cbc:PriceTypeCode"]).toBe("02");
    expect(linea["cac:Price"]["cbc:PriceAmount"]["#text"]).toBe("0.00");
    expect(linea["cac:TaxTotal"]["cac:TaxSubtotal"]["cac:TaxCategory"]["cac:TaxScheme"]["cbc:ID"]).toBe("9996");
  });

  // Error 3244: falta cac:PaymentTerms (FormaPago) en Factura/Boleta.
  it("incluye cac:PaymentTerms con FormaPago Contado", () => {
    const xml = construirXmlInvoice(baseFactura());
    const json = parser.parse(xml);
    const paymentTerms = json.Invoice["cac:PaymentTerms"];

    expect(paymentTerms["cbc:ID"]).toBe("FormaPago");
    expect(paymentTerms["cbc:PaymentMeansID"]).toBe("Contado");
  });

  // Error 3270 (confirmado para Nota de Débito, aplicado también acá por
  // consistencia): cada línea necesita PricingReference/AlternativeConditionPrice.
  it("incluye cac:PricingReference/AlternativeConditionPrice en cada línea", () => {
    const xml = construirXmlInvoice(baseFactura({ items: [itemGravado, itemExonerado] }));
    const json = parser.parse(xml);
    const lineas = json.Invoice["cac:InvoiceLine"];

    for (const linea of lineas) {
      const precio = linea["cac:PricingReference"]["cac:AlternativeConditionPrice"]["cbc:PriceAmount"];
      expect(precio["#text"]).toBeDefined();
    }
  });

  it("usa cac:LegalMonetaryTotal (no RequestedMonetaryTotal) para Factura/Boleta", () => {
    const xml = construirXmlInvoice(baseFactura());
    const json = parser.parse(xml);
    expect(json.Invoice["cac:LegalMonetaryTotal"]).toBeDefined();
    expect(json.Invoice["cac:RequestedMonetaryTotal"]).toBeUndefined();
  });
});

describe("construirXmlDebitNote — regresión de bugs reales de SUNAT Beta", () => {
  // cvc-particle: DebitNote-2 exige cac:RequestedMonetaryTotal, no LegalMonetaryTotal.
  it("usa cac:RequestedMonetaryTotal en vez de cac:LegalMonetaryTotal", () => {
    const xml = construirXmlDebitNote(baseNota(TipoComprobante.NOTA_DEBITO));
    const json = parser.parse(xml);
    expect(json.DebitNote["cac:RequestedMonetaryTotal"]).toBeDefined();
    expect(json.DebitNote["cac:LegalMonetaryTotal"]).toBeUndefined();
  });

  // Error 3270: cada DebitNoteLine necesita PricingReference/AlternativeConditionPrice.
  it("incluye cac:PricingReference/AlternativeConditionPrice en cada línea", () => {
    const xml = construirXmlDebitNote(baseNota(TipoComprobante.NOTA_DEBITO));
    const json = parser.parse(xml);
    const linea = json.DebitNote["cac:DebitNoteLine"];
    expect(linea["cac:PricingReference"]["cac:AlternativeConditionPrice"]["cbc:PriceAmount"]["#text"]).toBeDefined();
  });

  it("referencia el documento afectado y el motivo (DiscrepancyResponse + BillingReference)", () => {
    const xml = construirXmlDebitNote(baseNota(TipoComprobante.NOTA_DEBITO));
    const json = parser.parse(xml);
    expect(json.DebitNote["cac:DiscrepancyResponse"]["cbc:ReferenceID"]).toBe("F001-1");
    expect(json.DebitNote["cac:BillingReference"]["cac:InvoiceDocumentReference"]["cbc:ID"]).toBe("F001-1");
  });
});

describe("construirXmlCreditNote — regresión de bugs reales de SUNAT Beta", () => {
  it("usa cac:LegalMonetaryTotal (no RequestedMonetaryTotal, a diferencia de la Nota de Débito)", () => {
    const xml = construirXmlCreditNote(baseNota(TipoComprobante.NOTA_CREDITO));
    const json = parser.parse(xml);
    expect(json.CreditNote["cac:LegalMonetaryTotal"]).toBeDefined();
    expect(json.CreditNote["cac:RequestedMonetaryTotal"]).toBeUndefined();
  });

  it("incluye cac:PricingReference/AlternativeConditionPrice en cada línea", () => {
    const xml = construirXmlCreditNote(baseNota(TipoComprobante.NOTA_CREDITO));
    const json = parser.parse(xml);
    const linea = json.CreditNote["cac:CreditNoteLine"];
    expect(linea["cac:PricingReference"]["cac:AlternativeConditionPrice"]["cbc:PriceAmount"]["#text"]).toBeDefined();
  });

  it("referencia el documento afectado y el motivo (DiscrepancyResponse + BillingReference)", () => {
    const xml = construirXmlCreditNote(baseNota(TipoComprobante.NOTA_CREDITO));
    const json = parser.parse(xml);
    expect(json.CreditNote["cac:DiscrepancyResponse"]["cbc:ReferenceID"]).toBe("F001-1");
    expect(json.CreditNote["cac:DiscrepancyResponse"]["cbc:ResponseCode"]).toBe("01");
  });
});
