import { create } from "xmlbuilder2";
import { TipoComprobante } from "@/generated/prisma/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { extensionesUbl, firmaPlaceholder } from "./comun";

export interface ComunicacionBajaItemInput {
  numeroLinea: number;
  tipoComprobante: Extract<TipoComprobante, "FACTURA" | "NOTA_CREDITO" | "NOTA_DEBITO">;
  serie: string;
  correlativo: number;
  motivo: string;
}

export interface ComunicacionBajaXmlInput {
  identificador: string; // ej. RA-20261219-1
  fechaGeneracion: Date; // fecha de emisión del comprobante a dar de baja
  fechaComunicacion: Date; // fecha en la que se comunica la baja
  emisor: {
    ruc: string;
    razonSocial: string;
  };
  items: ComunicacionBajaItemInput[];
}

export function construirIdentificadorBaja(fechaComunicacion: Date, correlativoDia: number): string {
  const fechaSinGuiones = formatearFechaPeru(fechaComunicacion).replace(/-/g, "");
  return `RA-${fechaSinGuiones}-${correlativoDia}`;
}

export function nombreArchivoComunicacionBaja(ruc: string, identificador: string): string {
  return `${ruc}-${identificador}`;
}

// Comunicación de Baja SUNAT (VoidedDocuments — UBL 2.0, CustomizationID 1.0).
// Anula Facturas y sus Notas de Crédito/Débito mediante billService#sendSummary.
export function construirXmlComunicacionBaja(data: ComunicacionBajaXmlInput): string {
  const doc = {
    VoidedDocuments: {
      "@xmlns": "urn:sunat:names:specification:ubl:peru:schema:xsd:VoidedDocuments-1",
      "@xmlns:cac": "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
      "@xmlns:cbc": "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
      "@xmlns:ds": "http://www.w3.org/2000/09/xmldsig#",
      "@xmlns:ext": "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
      "@xmlns:sac": "urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1",
      "@xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
      ...extensionesUbl(),
      "cbc:UBLVersionID": "2.0",
      "cbc:CustomizationID": "1.0",
      "cbc:ID": data.identificador,
      "cbc:ReferenceDate": formatearFechaPeru(data.fechaGeneracion),
      "cbc:IssueDate": formatearFechaPeru(data.fechaComunicacion),
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      "cac:AccountingSupplierParty": {
        "cbc:CustomerAssignedAccountID": data.emisor.ruc,
        "cbc:AdditionalAccountID": "6",
        "cac:Party": {
          "cac:PartyLegalEntity": {
            "cbc:RegistrationName": data.emisor.razonSocial,
          },
        },
      },
      "sac:VoidedDocumentsLine": data.items.map((item) => ({
        "cbc:LineID": item.numeroLinea,
        "cbc:DocumentTypeCode": CODIGO_TIPO_DOCUMENTO[item.tipoComprobante],
        "sac:DocumentSerialID": item.serie,
        "sac:DocumentNumberID": item.correlativo,
        "sac:VoidReasonDescription": item.motivo,
      })),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
