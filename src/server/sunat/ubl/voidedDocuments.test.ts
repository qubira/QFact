import { XMLParser } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { TipoComprobante } from "@/generated/prisma/client";
import {
  construirIdentificadorBaja,
  construirXmlComunicacionBaja,
  nombreArchivoComunicacionBaja,
} from "./voidedDocuments";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false });

describe("voidedDocuments — Comunicación de Baja (RA)", () => {
  it("genera el identificador RA-YYYYMMDD-N en hora Perú y el nombre de archivo SUNAT", () => {
    const id = construirIdentificadorBaja(new Date("2026-12-19T16:00:00Z"), 3);
    expect(id).toBe("RA-20261219-3");
    expect(nombreArchivoComunicacionBaja("10764275981", id)).toBe("10764275981-RA-20261219-3");
  });

  it("construye XML VoidedDocuments UBL 2.0 válido para SUNAT", () => {
    const xml = construirXmlComunicacionBaja({
      identificador: "RA-20261219-1",
      fechaGeneracion: new Date("2026-12-18T15:00:00Z"),
      fechaComunicacion: new Date("2026-12-19T16:00:00Z"),
      emisor: { ruc: "10764275981", razonSocial: "QUBIRA RUC 10" },
      items: [
        {
          numeroLinea: 1,
          tipoComprobante: TipoComprobante.FACTURA,
          serie: "F001",
          correlativo: 42,
          motivo: "Error en el RUC del cliente",
        },
      ],
    });

    const json = parser.parse(xml);
    const root = json.VoidedDocuments;

    expect(root["cbc:UBLVersionID"]).toBe("2.0");
    expect(root["cbc:CustomizationID"]).toBe("1.0");
    expect(root["cbc:ID"]).toBe("RA-20261219-1");
    expect(root["cbc:ReferenceDate"]).toBe("2026-12-18");
    expect(root["cbc:IssueDate"]).toBe("2026-12-19");
    expect(root["cac:AccountingSupplierParty"]["cbc:CustomerAssignedAccountID"]).toBe("10764275981");

    const linea = root["sac:VoidedDocumentsLine"];
    expect(linea["cbc:DocumentTypeCode"]).toBe("01");
    expect(linea["sac:DocumentSerialID"]).toBe("F001");
    expect(linea["sac:DocumentNumberID"]).toBe("42");
    expect(linea["sac:VoidReasonDescription"]).toBe("Error en el RUC del cliente");
  });
});
