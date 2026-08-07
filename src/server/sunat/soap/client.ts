import { create } from "xmlbuilder2";
import { zipXml, unzipPrimerArchivo } from "./zip";
import { extraerApplicationResponse, extraerTicket, extraerStatus } from "./respuesta";

export interface SunatSoapClientConfig {
  endpoint: string;
  ruc: string;
  // Usuario secundario SOL (sin el RUC) y su clave — se descifran en
  // server/tenants/certificados o crypto antes de llegar acá.
  usuarioSol: string;
  claveSol: string;
}

// SOAPAction por operación — confirmado contra el WSDL real de billService
// Beta (https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService?wsdl).
const SOAP_ACTIONS = {
  sendBill: "urn:sendBill",
  sendSummary: "urn:sendSummary",
  getStatus: "urn:getStatus",
  getStatusAR: "urn:getStatusAR",
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cuerpo específico de cada operación SOAP
function construirEnvelope(operacion: string, cuerpo: Record<string, any>, config: SunatSoapClientConfig): string {
  const doc = {
    "soapenv:Envelope": {
      "@xmlns:soapenv": "http://schemas.xmlsoap.org/soap/envelope/",
      "@xmlns:ser": "http://service.sunat.gob.pe",
      "soapenv:Header": {
        "wsse:Security": {
          "@xmlns:wsse": "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd",
          "wsse:UsernameToken": {
            // Convención SUNAT: usuario = RUC + usuario secundario SOL.
            "wsse:Username": `${config.ruc}${config.usuarioSol}`,
            "wsse:Password": config.claveSol,
          },
        },
      },
      "soapenv:Body": {
        [`ser:${operacion}`]: cuerpo,
      },
    },
  };
  return create({ version: "1.0", encoding: "UTF-8" }, doc).end();
}

// Sin esto, un SUNAT que no responde deja la request colgada indefinidamente
// (nada en el fetch nativo la corta sola) — el comprobante quedaría "en
// limbo" en vez de poder reintentarse.
const TIMEOUT_SOAP_MS = 30_000;

async function postSoap(
  config: SunatSoapClientConfig,
  soapAction: string,
  envelope: string,
): Promise<string> {
  let respuesta: Response;
  try {
    respuesta = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml;charset=UTF-8",
        SOAPAction: soapAction,
      },
      body: envelope,
      signal: AbortSignal.timeout(TIMEOUT_SOAP_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(`SUNAT no respondió en ${TIMEOUT_SOAP_MS / 1000}s (${config.endpoint})`);
    }
    throw error;
  }

  const texto = await respuesta.text();

  // SUNAT devuelve HTTP 500 para SOAP Faults de negocio (rechazo, RUC no
  // autorizado, etc.), no solo para fallas de infraestructura — por eso no
  // se puede cortar solo con respuesta.ok; hay que parsear el cuerpo igual.
  if (!respuesta.ok && !texto.includes("Fault")) {
    throw new Error(
      `SUNAT respondió HTTP ${respuesta.status} sin un SOAP Fault reconocible: ${texto.slice(0, 500)}`,
    );
  }

  return texto;
}

export interface RespuestaConsulta {
  statusCode: string;
  statusMessage?: string;
  cdrXml: string | null;
}

export class SunatSoapClient {
  constructor(private readonly config: SunatSoapClientConfig) {}

  // Factura / Nota de Crédito / Nota de Débito — síncrono, CDR inmediato.
  // Lanza SunatSoapFaultError (ver respuesta.ts) si SUNAT rechaza el envío
  // a nivel SOAP; devuelve el XML del CDR si todo va bien.
  async sendBill(nombreArchivo: string, xmlFirmado: string): Promise<string> {
    const zipBuffer = await zipXml(nombreArchivo, xmlFirmado);
    const envelope = construirEnvelope(
      "sendBill",
      { fileName: `${nombreArchivo}.zip`, contentFile: zipBuffer.toString("base64") },
      this.config,
    );

    const respuestaXml = await postSoap(this.config, SOAP_ACTIONS.sendBill, envelope);
    const applicationResponseBase64 = extraerApplicationResponse(respuestaXml);
    const cdrZip = Buffer.from(applicationResponseBase64, "base64");
    const { contenido } = await unzipPrimerArchivo(cdrZip);
    return contenido;
  }

  // Boleta — resumen diario, asíncrono: devuelve un ticket; el CDR se
  // recoge después con getStatus(ticket). Comportamiento a confirmar en
  // Beta con el RUC de prueba (ver server/sunat/soap/README.md).
  async sendSummary(nombreArchivo: string, xmlResumen: string): Promise<string> {
    const zipBuffer = await zipXml(nombreArchivo, xmlResumen);
    const envelope = construirEnvelope(
      "sendSummary",
      { fileName: `${nombreArchivo}.zip`, contentFile: zipBuffer.toString("base64") },
      this.config,
    );

    const respuestaXml = await postSoap(this.config, SOAP_ACTIONS.sendSummary, envelope);
    return extraerTicket(respuestaXml);
  }

  // Consulta un ticket de sendSummary. statusCode "0" => cdrXml tiene el
  // CDR; otros códigos => todavía en proceso o error (se interpreta en
  // server/comprobantes, no acá).
  async getStatus(ticket: string): Promise<RespuestaConsulta> {
    const envelope = construirEnvelope("getStatus", { ticket }, this.config);
    const respuestaXml = await postSoap(this.config, SOAP_ACTIONS.getStatus, envelope);
    return this.resolverStatus(respuestaXml, "getStatusResponse");
  }

  // Re-consulta el CDR de un comprobante ya enviado por sendBill. La
  // operación real en el WSDL de SUNAT se llama getStatusAR (no
  // "getStatusCdr" — nombre que se usa informalmente en la documentación).
  async getStatusAR(
    rucEmisor: string,
    tipoDocumento: string,
    serie: string,
    numero: number,
  ): Promise<RespuestaConsulta> {
    const envelope = construirEnvelope(
      "getStatusAR",
      {
        rucComprobante: rucEmisor,
        tipoComprobante: tipoDocumento,
        serieComprobante: serie,
        numeroComprobante: String(numero),
      },
      this.config,
    );
    const respuestaXml = await postSoap(this.config, SOAP_ACTIONS.getStatusAR, envelope);
    return this.resolverStatus(respuestaXml, "getStatusResponseAR");
  }

  private async resolverStatus(
    respuestaXml: string,
    operacion: "getStatusResponse" | "getStatusResponseAR",
  ): Promise<RespuestaConsulta> {
    const status = extraerStatus(respuestaXml, operacion);
    if (!status.content) {
      return { statusCode: status.statusCode, statusMessage: status.statusMessage, cdrXml: null };
    }
    const zip = Buffer.from(status.content, "base64");
    const { contenido } = await unzipPrimerArchivo(zip);
    return { statusCode: status.statusCode, statusMessage: status.statusMessage, cdrXml: contenido };
  }
}
