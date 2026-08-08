import { create } from "xmlbuilder2";
import { z } from "zod";
import { formatearFechaPeru, formatearHoraPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import { TipoComprobante } from "@/generated/prisma/client";
import { NAMESPACES_COMUNES, extensionesUbl, firmaPlaceholder, idDocumento } from "./comun";

// Estructura confirmada contra un envío real a SUNAT Beta (RUC 10764275981)
// Y contra la plantilla de Greenter (librería PHP de referencia del
// ecosistema, con miles de emisores reales en producción) — ver
// server/sunat/ubl/README.md para el historial de la primera versión, que
// SUNAT rechazó con fault 306 por tener mal ubicados varios elementos
// (PartyIdentification en vez de CustomerAssignedAccountID, OriginAddress
// como hermano de Delivery en vez de anidado en Delivery/Despatch, placa de
// vehículo en ShipmentStage en vez de en TransportHandlingUnit, etc.).
// Pendiente todavía: repetir el envío real con esta versión corregida.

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

// Mismo patrón interno que partySupplier/partyCustomer en comun.ts
// (Party/PartyIdentification/PartyLegalEntity) — la diferencia con Invoice
// es solo el nombre del tag contenedor (DespatchSupplierParty/
// DeliveryCustomerParty en vez de AccountingSupplierParty/AccountingCustomerParty).
function partyConDocumento(tipoDoc: string, numDoc: string, razonSocial: string) {
  return {
    "cac:Party": {
      "cac:PartyIdentification": {
        "cbc:ID": {
          "@schemeID": tipoDoc,
          "@schemeName": "Documento de Identidad",
          "@schemeAgencyName": "PE:SUNAT",
          "@schemeURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
          "#": numDoc,
        },
      },
      "cac:PartyLegalEntity": { "cbc:RegistrationName": razonSocial },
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
  const carrierOChofer = esTransportePublico(data.modalidadTraslado)
    ? {
        "cac:CarrierParty": {
          "cac:PartyIdentification": {
            "cbc:ID": { "@schemeID": data.transportista!.tipoDoc, "#": data.transportista!.numDoc },
          },
          "cac:PartyLegalEntity": { "cbc:RegistrationName": data.transportista!.razonSocial },
        },
      }
    : {
        "cac:DriverPerson": {
          "cbc:ID": {
            "@schemeID": data.conductor!.tipoDoc,
            "@schemeName": "Documento de Identidad",
            "@schemeAgencyName": "PE:SUNAT",
            "@schemeURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
            "#": data.conductor!.numDoc,
          },
          "cbc:FirstName": data.conductor!.nombres,
        },
      };

  return {
    "cac:ShipmentStage": {
      "cbc:TransportModeCode": {
        "@listName": "Modalidad de traslado",
        "@listAgencyName": "PE:SUNAT",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo18",
        "#": data.modalidadTraslado,
      },
      "cac:TransitPeriod": { "cbc:StartDate": formatearFechaPeru(data.fechaInicioTraslado) },
      ...carrierOChofer,
    },
  };
}

function delivery(data: GuiaRemisionXmlInput) {
  return {
    "cac:Delivery": {
      "cac:DeliveryAddress": {
        "cbc:ID": { "@schemeAgencyName": "PE:INEI", "@schemeName": "Ubigeos", "#": data.llegada.ubigeo },
        "cac:AddressLine": { "cbc:Line": data.llegada.direccion },
      },
      // La dirección de partida va anidada acá, NO como hermano de Delivery
      // — confirmado contra la plantilla de referencia (Greenter). La
      // primera versión de este builder la tenía mal ubicada (cac:OriginAddress
      // como hijo directo de cac:Shipment), lo que probablemente causó el
      // rechazo real con fault 306.
      "cac:Despatch": {
        "cac:DespatchAddress": {
          "cbc:ID": { "@schemeAgencyName": "PE:INEI", "@schemeName": "Ubigeos", "#": data.partida.ubigeo },
          "cac:AddressLine": { "cbc:Line": data.partida.direccion },
        },
      },
    },
  };
}

function shipment(data: GuiaRemisionXmlInput) {
  return {
    "cac:Shipment": {
      "cbc:ID": "SUNAT_Envio",
      "cbc:HandlingCode": {
        "@listAgencyName": "PE:SUNAT",
        "@listName": "Motivo de traslado",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo20",
        "#": data.motivoTraslado,
      },
      ...(data.motivoTrasladoDescripcion ? { "cbc:HandlingInstructions": data.motivoTrasladoDescripcion } : {}),
      "cbc:GrossWeightMeasure": { "@unitCode": data.pesoBrutoUnidadMedida, "#": data.pesoBrutoTotal },
      // Bultos: hijo directo de Shipment, no anidado en TransportHandlingUnit
      // (ese elemento es para contenedores/precintos o el vehículo, no bultos).
      ...(data.numeroBultos ? { "cbc:TotalTransportHandlingUnitQuantity": data.numeroBultos } : {}),
      ...shipmentStage(data),
      ...delivery(data),
      // Placa del vehículo (transporte privado) va en TransportHandlingUnit,
      // no en ShipmentStage/TransportMeans (ese elemento no existe en el
      // esquema real de SUNAT para esta versión de GRE).
      ...(!esTransportePublico(data.modalidadTraslado)
        ? { "cac:TransportHandlingUnit": { "cac:TransportEquipment": { "cbc:ID": data.vehiculo!.placa } } }
        : {}),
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
      // "1.0", no "2.0" como Invoice/CreditNote/DebitNote: confirmado con un
      // rechazo real (fault 2112, "CustomizationID - La version del
      // documento no es correcta") contra el billService SOAP clásico de
      // GRE. "2.0" es lo que exige el sistema de recepción MÁS NUEVO de
      // SUNAT para guías (API REST api-cpe.sunat.gob.pe), no este endpoint.
      "cbc:CustomizationID": "1.0",
      "cbc:ID": idDocumento(data.serie, data.correlativo),
      "cbc:IssueDate": formatearFechaPeru(data.fechaEmision),
      "cbc:IssueTime": formatearHoraPeru(data.fechaEmision),
      "cbc:DespatchAdviceTypeCode": {
        "@listAgencyName": "PE:SUNAT",
        "@listName": "Tipo de Documento",
        "@listURI": "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01",
        "#": CODIGO_TIPO_DOCUMENTO[TipoComprobante.GUIA_REMISION_REMITENTE],
      },
      ...firmaPlaceholder(data.emisor.ruc, data.emisor.razonSocial),
      "cac:DespatchSupplierParty": partyConDocumento("6", data.emisor.ruc, data.emisor.razonSocial),
      "cac:DeliveryCustomerParty": partyConDocumento(
        data.destinatario.tipoDoc,
        data.destinatario.numDoc,
        data.destinatario.razonSocial,
      ),
      ...shipment(data),
      "cac:DespatchLine": data.items.map(despatchLine),
    },
  };

  return create({ version: "1.0", encoding: "UTF-8" }, doc).end({ prettyPrint: true });
}
