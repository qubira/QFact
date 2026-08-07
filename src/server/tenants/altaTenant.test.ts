import { describe, expect, it } from "vitest";
import { altaClienteSchema } from "./altaTenant";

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
