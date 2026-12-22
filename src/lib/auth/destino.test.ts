import { describe, expect, it } from "vitest";
import { destinoTrasLogin } from "./destino";

describe("destinoTrasLogin", () => {
  it("respeta rutas internas del panel", () => {
    expect(destinoTrasLogin("/dashboard/emisor", "OPERADOR")).toBe("/dashboard/emisor");
    expect(destinoTrasLogin("/admin/planes", "PLATFORM_ADMIN")).toBe("/admin/planes");
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "/dashboard/../\\evil.com", "/dashboardevil", ""])(
    "ignora destinos externos o inválidos: %s",
    (next) => {
      expect(destinoTrasLogin(next, "OPERADOR")).toBe("/dashboard");
    },
  );

  it("no manda a un rol a la sección del otro", () => {
    expect(destinoTrasLogin("/dashboard", "PLATFORM_ADMIN")).toBe("/admin");
    expect(destinoTrasLogin("/admin/tenants", "TENANT_ADMIN")).toBe("/dashboard");
  });
});
