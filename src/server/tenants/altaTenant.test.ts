import { describe, expect, it } from "vitest";
import { altaClienteSchema, agregarEmisorSchema } from "./altaTenant";

const inputValido = {
  nombreComercial: "Cliente de Prueba S.A.C.",
  emailContacto: "contacto@cliente.pe",
  ruc: "20123456789",
  razonSocial: "Cliente de Prueba S.A.C.",
  ubigeo: "150101",
  direccion: "Av. Siempre Viva 123",
  emailUsuarioAdmin: "admin@cliente.pe",
};

describe("altaClienteSchema", () => {
  it("acepta un input válido completo", () => {
    expect(altaClienteSchema.safeParse(inputValido).success).toBe(true);
  });

  it("acepta nombreComercialEmisor como opcional", () => {
    const resultado = altaClienteSchema.safeParse({ ...inputValido, nombreComercialEmisor: "Nombre Comercial" });
    expect(resultado.success).toBe(true);
  });

  it("rechaza un RUC que no tiene 11 dígitos", () => {
    expect(altaClienteSchema.safeParse({ ...inputValido, ruc: "123" }).success).toBe(false);
    expect(altaClienteSchema.safeParse({ ...inputValido, ruc: "201234567890" }).success).toBe(false);
  });

  it("rechaza un RUC con letras", () => {
    expect(altaClienteSchema.safeParse({ ...inputValido, ruc: "2012345678A" }).success).toBe(false);
  });

  it("rechaza un email de contacto inválido", () => {
    expect(altaClienteSchema.safeParse({ ...inputValido, emailContacto: "no-es-un-email" }).success).toBe(false);
  });

  it("rechaza un email de usuario admin inválido", () => {
    expect(altaClienteSchema.safeParse({ ...inputValido, emailUsuarioAdmin: "no-es-un-email" }).success).toBe(false);
  });

  it("rechaza campos requeridos vacíos", () => {
    expect(altaClienteSchema.safeParse({ ...inputValido, nombreComercial: "" }).success).toBe(false);
    expect(altaClienteSchema.safeParse({ ...inputValido, razonSocial: "" }).success).toBe(false);
    expect(altaClienteSchema.safeParse({ ...inputValido, ubigeo: "" }).success).toBe(false);
    expect(altaClienteSchema.safeParse({ ...inputValido, direccion: "" }).success).toBe(false);
  });
});

describe("agregarEmisorSchema", () => {
  const emisorValido = {
    ruc: "20123456789",
    razonSocial: "Sucursal Dos S.A.C.",
    ubigeo: "150101",
    direccion: "Av. Siempre Viva 456",
  };

  it("acepta un input válido (mismos campos de emisor que altaClienteSchema)", () => {
    expect(agregarEmisorSchema.safeParse(emisorValido).success).toBe(true);
  });

  it("no exige datos de tenant ni de usuario admin — solo el emisor", () => {
    const resultado = agregarEmisorSchema.safeParse(emisorValido);
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data).not.toHaveProperty("nombreComercial");
      expect(resultado.data).not.toHaveProperty("emailUsuarioAdmin");
    }
  });

  it("rechaza un RUC inválido", () => {
    expect(agregarEmisorSchema.safeParse({ ...emisorValido, ruc: "123" }).success).toBe(false);
  });

  it("permite NRUS solo con RUC 10 y lo rechaza con RUC 20", () => {
    expect(
      agregarEmisorSchema.safeParse({ ...emisorValido, ruc: "10764275981", regimenTributario: "NRUS" }).success,
    ).toBe(true);
    expect(
      agregarEmisorSchema.safeParse({ ...emisorValido, ruc: "20123456789", regimenTributario: "NRUS" }).success,
    ).toBe(false);
  });
});
