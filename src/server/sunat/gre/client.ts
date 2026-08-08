import { createHash } from "node:crypto";
import { parsearErrorGre } from "./errors";

// Cliente REST + OAuth2 para el sistema NUEVO de recepción de Guía de
// Remisión Electrónica — NO usa billService/SOAP (ver server/sunat/ubl/guiaRemision.ts
// para el historial: SUNAT rechazó el envío por SOAP con fault 1085,
// "Debe enviar las guias de remision por el nuevo sistema de recepcion").
//
// Contrato confirmado contra el manual oficial de SUNAT ("Manual de
// servicios web — Plataforma nueva GRE") y contra el código fuente real de
// thegreenter/gre-api (cliente PHP generado desde el OpenAPI de SUNAT,
// usado en producción por miles de emisores).
//
// Hosts — verificados por conectividad real (no solo DNS) desde esta
// máquina:
// - api-seguridad.sunat.gob.pe (auth, Producción): responde bien.
// - api-cpe.sunat.gob.pe (envío/consulta, Producción): responde bien.
// - api-cpe-test.sunat.gob.pe (envío/consulta, Beta): responde, pero con un
//   certificado TLS autofirmado (DEPTH_ZERO_SELF_SIGNED_CERT) — típico de un
//   ambiente sandbox. Node/fetch lo rechaza por defecto; probarlo en vivo
//   requeriría confiar explícitamente en ese certificado, algo que no se
//   automatiza acá por seguridad (no hay que bajar la guardia de TLS
//   globalmente solo por esto).
// - api-seguridad-test.sunat.gob.pe (el host "auth de Beta" que se podría
//   suponer que existe): no responde (timeout de conexión). Las credenciales
//   OAuth2 son a nivel de cuenta/RUC, no de ambiente — por eso acá Beta usa
//   el MISMO host de auth que Producción, solo cambia el host de contenido.
//
// Ninguno de los dos casos se pudo probar de punta a punta con una
// respuesta 200 real: hace falta un client_id/client_secret real, que se
// generan una sola vez desde el menú SOL del RUC con el login real del
// contribuyente — no es algo que se pueda automatizar. Ver
// server/sunat/ubl/README.md para el resto del historial de esta integración.
//
// Envío asíncrono: enviarGuia() devuelve un ticket, no un CDR inmediato —
// hay que consultarEnvio(ticket) después (posiblemente varias veces) hasta
// que indCdrGenerado sea true.

const TIMEOUT_MS = 30_000;

export interface SunatGreClientConfig {
  authEndpoint: string; // ej. https://api-seguridad.sunat.gob.pe/v1
  apiEndpoint: string; // ej. https://api-cpe.sunat.gob.pe/v1
  ruc: string;
  usuarioSol: string;
  claveSol: string;
  clientId: string;
  clientSecret: string;
}

export interface EnvioGreResultado {
  numTicket: string;
}

export interface ConsultaGreResultado {
  codRespuesta: string;
  cdrBase64: string | null;
  cdrGenerado: boolean;
  error: { numError: string; desError: string } | null;
}

async function fetchConTimeout(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(`SUNAT (GRE API) no respondió en ${TIMEOUT_MS / 1000}s (${url})`);
    }
    throw error;
  }
}

export class SunatGreClient {
  constructor(private readonly config: SunatGreClientConfig) {}

  // Un token nuevo por operación — más simple y seguro que cachear entre
  // invocaciones serverless, al costo de una llamada extra por envío/consulta
  // (SUNAT documenta ~1h de vigencia, pero el volumen de guías no lo justifica).
  private async obtenerToken(): Promise<string> {
    const url = `${this.config.authEndpoint}/clientessol/${this.config.clientId}/oauth2/token/`;
    const body = new URLSearchParams({
      grant_type: "password",
      scope: "https://api-cpe.sunat.gob.pe",
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      username: `${this.config.ruc}${this.config.usuarioSol}`,
      password: this.config.claveSol,
    });

    const respuesta = await fetchConTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    const texto = await respuesta.text();
    if (!respuesta.ok) {
      throw parsearErrorGre(respuesta.status, texto);
    }

    let data: { access_token?: string };
    try {
      data = JSON.parse(texto);
    } catch {
      throw new Error(`La respuesta del token OAuth2 de SUNAT no es JSON válido: ${texto.slice(0, 500)}`);
    }
    if (!data.access_token) {
      throw new Error(`La respuesta del token OAuth2 de SUNAT no trae access_token: ${texto.slice(0, 500)}`);
    }
    return data.access_token;
  }

  // nombreArchivo sin extensión, ej. "10764275981-09-T001-1" (mismo formato
  // que nombreArchivo() en server/sunat/ubl/comun.ts).
  async enviarGuia(nombreArchivo: string, zipBuffer: Buffer): Promise<EnvioGreResultado> {
    const token = await this.obtenerToken();
    const hashZip = createHash("sha256").update(zipBuffer).digest("hex");

    const url = `${this.config.apiEndpoint}/contribuyente/gem/comprobantes/${nombreArchivo}`;
    const respuesta = await fetchConTimeout(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        archivo: {
          nomArchivo: `${nombreArchivo}.zip`,
          arcGreZip: zipBuffer.toString("base64"),
          hashZip,
        },
      }),
    });

    const texto = await respuesta.text();
    if (!respuesta.ok) {
      throw parsearErrorGre(respuesta.status, texto);
    }

    let data: { numTicket?: string };
    try {
      data = JSON.parse(texto);
    } catch {
      throw new Error(`La respuesta de envío de SUNAT no es JSON válido: ${texto.slice(0, 500)}`);
    }
    if (!data.numTicket) {
      throw new Error(`La respuesta de envío de SUNAT no trae numTicket: ${texto.slice(0, 500)}`);
    }
    return { numTicket: data.numTicket };
  }

  async consultarEnvio(ticket: string): Promise<ConsultaGreResultado> {
    const token = await this.obtenerToken();
    const url = `${this.config.apiEndpoint}/contribuyente/gem/comprobantes/envios/${ticket}`;
    const respuesta = await fetchConTimeout(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    const texto = await respuesta.text();
    if (!respuesta.ok) {
      throw parsearErrorGre(respuesta.status, texto);
    }

    let data: {
      codRespuesta?: string;
      arcCdr?: string;
      indCdrGenerado?: boolean;
      error?: { numError: string; desError: string };
    };
    try {
      data = JSON.parse(texto);
    } catch {
      throw new Error(`La respuesta de consulta de SUNAT no es JSON válido: ${texto.slice(0, 500)}`);
    }

    return {
      codRespuesta: data.codRespuesta ?? "",
      cdrBase64: data.arcCdr ?? null,
      cdrGenerado: data.indCdrGenerado === true,
      error: data.error ?? null,
    };
  }
}
