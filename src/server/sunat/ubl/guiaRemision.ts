import { create } from "xmlbuilder2";
import { z } from "zod";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import { TipoComprobante } from "@/generated/prisma/client";
import { NAMESPACES_COMUNES, extensionesUbl, firmaPlaceholder, idDocumento } from "./comun";

// ADVERTENCIA: a diferencia de invoice.ts/creditNote.ts/debitNote.ts, esta
// estructura fue probada contra un envío real a SUNAT Beta (RUC
// 10764275981) y SUNAT la RECHAZÓ — SOAP Fault 306 ("No se puede
// leer/parsear el archivo XML"), sin apuntar a un campo específico. El
// resto del pipeline (auth, SOAP, firma XMLDSig) sí quedó confirmado
// funcionando. Falta seguir iterando la estructura del XML antes de usar
// esto con un cliente real — ver el detalle y las sospechas principales en
// server/sunat/ubl/README.md.

const itemGuiaSchema = z.object({
  numeroItem: z.number().int().positive(),
  codigoProducto: z.string().optional(),
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1),
  cantidad: z.string(), // Decimal serializado como string, igual que ComprobanteXmlInput
});

const direccionSchema = z.object({
  ubigeo: z.string().min(1),
  direccion: z.string().min(1),
});

const personaSchema = z.object({
  tipoDoc: z.string().min(1),
  numDoc: z.string().min(1),
  razonSocial: z.string().min(1),
});

export const guiaRemisionXmlSchema = z
  .object({
    serie: z.string().min(1),
    correlativo: z.number().int().positive(),
    fechaEmision: z.date(),
    emisor: z.object({ ruc: z.string().length(11), razonSocial: z.string().min(1) }),
    destinatario: personaSchema,
    motivoTraslado: z.string().min(1),
    motivoTrasladoDescripcion: z.string().optional(),
    modalidadTraslado: z.string().min(1),
    pesoBrutoTotal: z.string(),
    pesoBrutoUnidadMedida: z.string().default("KGM"),
    numeroBultos: z.number().int().positive().optional(),
    fechaInicioTraslado: z.date(),
    partida: direccionSchema,
    llegada: direccionSchema,
    // Modalidad pública (transportista) — exclusivo con vehiculo/conductor.
    transportista: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), razonSocial: z.string().min(1) }).optional(),
    // Modalidad privada (vehículo propio) — exclusivo con transportista.
    vehiculo: z.object({ placa: z.string().min(1) }).optional(),
    conductor: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), nombres: z.string().min(1) }).optional(),
    items: z.array(itemGuiaSchema).min(1),
  })
  .refine((data) => (esTransportePublico(data.modalidadTraslado) ? !!data.transportista : !!data.vehiculo && !!data.conductor), {
    message: "Transporte público requiere datos del transportista; transporte privado requiere vehículo y conductor",
    path: ["modalidadTraslado"],
  });

export type GuiaRemisionXmlInput = z.infer<typeof guiaRemisionXmlSchema>;

function despatchSupplierParty(emisor: GuiaRemisionXmlInput["emisor"]) {
  return {
    "cac:DespatchSupplierParty": {
      "cbc:CustomerAssignedAccountID": { "@schemeID": "6", "#": emisor.ruc },
      "cac:Party": {
        "cac:PartyLegalEntity": { "cbc:RegistrationName": emisor.razonSocial },
      },
    },
  };
}

function deliveryCustomerParty(destinatario: GuiaRemisionXmlInput["destinatario"]) {
  return {
    "cac:DeliveryCustomerParty": {
      "cbc:CustomerAssignedAccountID": { "@schemeID": destinatario.tipoDoc, "#": destinatario.numDoc },
      "cac:Party": {
        "cac:PartyLegalEntity": { "cbc:RegistrationName": destinatario.razonSocial },
      },
    },
  };
}

function despatchLine(item: GuiaRemisionXmlInput["items"][number]) {
  return {
    "cbc:ID": item.numeroItem,
    "cbc:DeliveredQuantity": { "@unitCode": item.unidadMedida, "#": item.cantidad },
    "cac:OrderLineReference": { "cbc:LineID": item.numeroItem },
    "cac:Item": {
      "cbc:Description": item.descripcion,
      ...(item.codigoProducto ? { "cac:SellersItemIdentification": { "cbc:ID": item.codigoProducto } } : {}),
    },
  };
}

function shipmentStage(data: GuiaRemisionXmlInput) {
  const transporte = esTransportePublico(data.modalidadTraslado)
    ? {
        "cac:CarrierParty": {
          "cac:PartyIdentification": {
            "cbc:ID": { "@schemeID": data.transportista!.tipoDoc, "#": data.transportista!.numDoc },
          },
          "cac:PartyLegalEntity": { "cbc:RegistrationName": data.transportista!.razonSocial },
        },
      }
    : {
        "cac:TransportMeans": {
          "cac:RoadTransport": { "cbc:LicensePlateID": data.vehiculo!.placa },
        },
        "cac:DriverPerson": {
          "cbc:ID": { "@schemeID": data.conductor!.tipoDoc, "#": data.conductor!.numDoc },
          "cbc:FirstName": data.conductor!.nombres,
        },
      };

  return {
    "cac:ShipmentStage": {
      "cbc:TransportModeCode": {
        "@listName": "Modalidad de traslado",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo18",
        "#": data.modalidadTraslado,
      },
      "cac:TransitPeriod": { "cbc:StartDate": formatearFechaPeru(data.fechaInicioTraslado) },
      ...transporte,
    },
  };
}

function shipment(data: GuiaRemisionXmlInput) {
  return {
    "cac:Shipment": {
      "cbc:ID": "1",
      "cbc:HandlingCode": {
        "@listAgencyName": "PE:SUNAT",
        "@listName": "Motivo de traslado",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo20",
        "#": data.motivoTraslado,
      },
      ...(data.motivoTrasladoDescripcion ? { "cbc:HandlingInstructions": data.motivoTrasladoDescripcion } : {}),
      "cbc:GrossWeightMeasure": { "@unitCode": data.pesoBrutoUnidadMedida, "#": data.pesoBrutoTotal },
      ...(data.numeroBultos
        ? { "cac:TransportHandlingUnit": { "cbc:TransportHandlingUnitQuantity": data.numeroBultos } }
        : {}),
      "cac:Delivery": {
        "cac:DeliveryAddress": {
          "cbc:ID": data.llegada.ubigeo,
          "cac:AddressLine": { "cbc:Line": data.llegada.direccion },
        },
      },
      "cac:OriginAddress": {
        "cbc:ID": data.partida.ubigeo,
        "cac:AddressLine": { "cbc:Line": data.partida.direccion },
      },
      ...shipmentStage(data),
    },
  };
}

export function construirXmlGuiaRemision(input: GuiaRemisionXmlInput): string {
  const data = guiaRemisionXmlSchema.parse(input);

  const doc = {
    DespatchAdvice: {
      "@xmlns": "urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2",
      ...NAMESPACES_COMUNES,
      ...extensionesUbl(),
      "cbc:UBLVersionID": "2.1",
      "cbc:CustomizationID": "2.0",
      "cbc:ID": idDocumento(data.serie, data.correlativo),
      "cbc:IssueDate": formatearFechaPeru(data.fechaEmision),
      "cbc:DespatchAdviceTypeCode": {
        "@listID": "0101",
        "@listAgencyName": "PE:SUNAT",
        "@listName": "Tipo de Documento",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01",
        "#": CODIGO_TIPO_DOCUMENTO[TipoComprobante.GUIA_REMISION_REMITENTE],
      },
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      ...despatchSupplierParty(data.emisor),
      ...deliveryCustomerParty(data.destinatario),
      ...shipment(data),
      "cac:DespatchLine": data.items.map(despatchLine),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
