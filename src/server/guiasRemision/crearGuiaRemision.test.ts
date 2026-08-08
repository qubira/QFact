import { describe, expect, it } from "vitest";
import { crearGuiaRemisionSchema } from "./crearGuiaRemision";

const base = {
  emisorId: "emisor-1",
  serie: "T001",
  fechaEmision: new Date("2026-08-07T15:00:00Z"),
  destinatario: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente de Prueba S.A.C." },
  motivoTraslado: "01",
  modalidadTraslado: "01",
  pesoBrutoTotal: 100.5,
  fechaInicioTraslado: new Date("2026-08-08T15:00:00Z"),
  partida: { ubigeo: "150101", direccion: "Av. Partida 123" },
  llegada: { ubigeo: "150102", direccion: "Av. Llegada 456" },
  transportista: { tipoDoc: "6", numDoc: "20999888777", razonSocial: "Transportes S.A.C." },
  items: [{ descripcion: "Cajas de prueba", unidadMedida: "NIU", cantidad: 10 }],
};

describe("crearGuiaRemisionSchema", () => {
  it("acepta un input válido de transporte público", () => {
    expect(crearGuiaRemisionSchema.safeParse(base).success).toBe(true);
  });

  it("rechaza transporte público sin transportista", () => {
    const sinTransportista = { ...base, transportista: undefined };
    expect(crearGuiaRemisionSchema.safeParse(sinTransportista).success).toBe(false);
  });

  it("acepta transporte privado con vehículo y conductor completos", () => {
    const privado = {
      ...base,
      transportista: undefined,
      modalidadTraslado: "02",
      vehiculo: { placa: "ABC-123" },
      conductor: { tipoDoc: "1", numDoc: "12345678", nombres: "Juan Pérez" },
    };
    expect(crearGuiaRemisionSchema.safeParse(privado).success).toBe(true);
  });

  it("rechaza un destinatario con RUC que no tiene 11 dígitos", () => {
    const invalido = { ...base, destinatario: { ...base.destinatario, tipoDoc: "6", numDoc: "123" } };
    expect(crearGuiaRemisionSchema.safeParse(invalido).success).toBe(false);
  });

  it("rechaza un destinatario con DNI que no tiene 8 dígitos", () => {
    const invalido = { ...base, destinatario: { ...base.destinatario, tipoDoc: "1", numDoc: "123" } };
    expect(crearGuiaRemisionSchema.safeParse(invalido).success).toBe(false);
  });

  it("acepta otros tipos de documento sin exigir un formato específico", () => {
    const pasaporte = { ...base, destinatario: { ...base.destinatario, tipoDoc: "7", numDoc: "AB123456" } };
    expect(crearGuiaRemisionSchema.safeParse(pasaporte).success).toBe(true);
  });

  it("rechaza peso bruto total no positivo", () => {
    expect(crearGuiaRemisionSchema.safeParse({ ...base, pesoBrutoTotal: 0 }).success).toBe(false);
    expect(crearGuiaRemisionSchema.safeParse({ ...base, pesoBrutoTotal: -5 }).success).toBe(false);
  });

  it("rechaza una lista de ítems vacía", () => {
    expect(crearGuiaRemisionSchema.safeParse({ ...base, items: [] }).success).toBe(false);
  });

  it("usa KGM como unidad de peso por defecto", () => {
    const resultado = crearGuiaRemisionSchema.safeParse(base);
    expect(resultado.success && resultado.data.pesoBrutoUnidadMedida).toBe("KGM");
  });
});
