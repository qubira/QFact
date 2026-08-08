import { XMLParser } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { construirXmlGuiaRemision, guiaRemisionXmlSchema, type GuiaRemisionXmlInput } from "./guiaRemision";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false });

const base: GuiaRemisionXmlInput = {
  serie: "T001",
  correlativo: 1,
  fechaEmision: new Date("2026-08-07T15:00:00Z"),
  emisor: { ruc: "10764275981", razonSocial: "QUBIRA S.A.C." },
  destinatario: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente de Prueba S.A.C." },
  motivoTraslado: "01",
  modalidadTraslado: "01",
  pesoBrutoTotal: "100.500",
  pesoBrutoUnidadMedida: "KGM",
  fechaInicioTraslado: new Date("2026-08-08T15:00:00Z"),
  partida: { ubigeo: "150101", direccion: "Av. Partida 123" },
  llegada: { ubigeo: "150102", direccion: "Av. Llegada 456" },
  transportista: { tipoDoc: "6", numDoc: "20999888777", razonSocial: "Transportes S.A.C." },
  items: [{ numeroItem: 1, descripcion: "Cajas de prueba", unidadMedida: "NIU", cantidad: "10" }],
};

describe("guiaRemisionXmlSchema", () => {
  it("acepta transporte público con datos de transportista", () => {
    expect(guiaRemisionXmlSchema.safeParse(base).success).toBe(true);
  });

  it("rechaza transporte público sin datos de transportista", () => {
    const sinTransportista = { ...base, transportista: undefined };
    expect(guiaRemisionXmlSchema.safeParse(sinTransportista).success).toBe(false);
  });

  it("acepta transporte privado con vehículo y conductor", () => {
    const privado = {
      ...base,
      transportista: undefined,
      modalidadTraslado: "02",
      vehiculo: { placa: "ABC-123" },
      conductor: { tipoDoc: "1", numDoc: "12345678", nombres: "Juan Pérez" },
    };
    expect(guiaRemisionXmlSchema.safeParse(privado).success).toBe(true);
  });

  it("rechaza transporte privado sin vehículo o sin conductor", () => {
    const privadoSinConductor = { ...base, transportista: undefined, modalidadTraslado: "02", vehiculo: { placa: "ABC-123" } };
    expect(guiaRemisionXmlSchema.safeParse(privadoSinConductor).success).toBe(false);
  });
});

describe("construirXmlGuiaRemision", () => {
  it("usa el código de catálogo 01 = 09 para DespatchAdviceTypeCode", () => {
    const xml = construirXmlGuiaRemision(base);
    const json = parser.parse(xml);
    expect(json.DespatchAdvice["cbc:DespatchAdviceTypeCode"]["#text"]).toBe("09");
  });

  it("en transporte público incluye CarrierParty en ShipmentStage y no incluye vehículo/conductor", () => {
    const xml = construirXmlGuiaRemision(base);
    const json = parser.parse(xml);
    const stage = json.DespatchAdvice["cac:Shipment"]["cac:ShipmentStage"];
    expect(stage["cac:CarrierParty"]).toBeDefined();
    expect(stage["cac:DriverPerson"]).toBeUndefined();
    expect(json.DespatchAdvice["cac:Shipment"]["cac:TransportHandlingUnit"]).toBeUndefined();
  });

  it("en transporte privado incluye DriverPerson en ShipmentStage y la placa en TransportHandlingUnit", () => {
    const privado: GuiaRemisionXmlInput = {
      ...base,
      transportista: undefined,
      modalidadTraslado: "02",
      vehiculo: { placa: "ABC-123" },
      conductor: { tipoDoc: "1", numDoc: "12345678", nombres: "Juan Pérez" },
    };
    const xml = construirXmlGuiaRemision(privado);
    const json = parser.parse(xml);
    const stage = json.DespatchAdvice["cac:Shipment"]["cac:ShipmentStage"];
    expect(stage["cac:DriverPerson"]["cbc:FirstName"]).toBe("Juan Pérez");
    expect(stage["cac:CarrierParty"]).toBeUndefined();
    expect(json.DespatchAdvice["cac:Shipment"]["cac:TransportHandlingUnit"]["cac:TransportEquipment"]["cbc:ID"]).toBe(
      "ABC-123",
    );
  });

  it("incluye el motivo de traslado (catálogo 20) en cbc:HandlingCode", () => {
    const xml = construirXmlGuiaRemision(base);
    const json = parser.parse(xml);
    expect(json.DespatchAdvice["cac:Shipment"]["cbc:HandlingCode"]["#text"]).toBe("01");
  });

  it("incluye el peso bruto total con su unidad de medida", () => {
    const xml = construirXmlGuiaRemision(base);
    const json = parser.parse(xml);
    const peso = json.DespatchAdvice["cac:Shipment"]["cbc:GrossWeightMeasure"];
    expect(peso["#text"]).toBe("100.500");
    expect(peso["@unitCode"]).toBe("KGM");
  });

  it("incluye la dirección de llegada en Delivery/DeliveryAddress y la de partida anidada en Delivery/Despatch/DespatchAddress", () => {
    const xml = construirXmlGuiaRemision(base);
    const json = parser.parse(xml);
    const delivery = json.DespatchAdvice["cac:Shipment"]["cac:Delivery"];
    expect(delivery["cac:DeliveryAddress"]["cbc:ID"]["#text"]).toBe("150102");
    expect(delivery["cac:Despatch"]["cac:DespatchAddress"]["cbc:ID"]["#text"]).toBe("150101");
  });

  it("incluye cada ítem como cac:DespatchLine", () => {
    const xml = construirXmlGuiaRemision({
      ...base,
      items: [
        { numeroItem: 1, descripcion: "Item A", unidadMedida: "NIU", cantidad: "5" },
        { numeroItem: 2, descripcion: "Item B", unidadMedida: "KGM", cantidad: "3" },
      ],
    });
    const json = parser.parse(xml);
    const lineas = json.DespatchAdvice["cac:DespatchLine"];
    expect(lineas).toHaveLength(2);
    expect(lineas[0]["cac:Item"]["cbc:Description"]).toBe("Item A");
    expect(lineas[1]["cbc:DeliveredQuantity"]["#text"]).toBe("3");
  });
});
