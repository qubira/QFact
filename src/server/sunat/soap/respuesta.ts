import { XMLParser } from "fast-xml-parser";

// removeNSPrefix: la respuesta de SUNAT usa distintos prefijos de namespace
// según el operation (soap-env, soapenv, ns2...) — normalizamos para no
// tener que adivinar el prefijo exacto.
const parser = new XMLParser({ removeNSPrefix: true, ignoreAttributes: true });

export class SunatSoapFaultError extends Error {
  constructor(
    public readonly faultCode: string,
    faultString: string,
  ) {
    super(`SUNAT respondió con el error ${/\d+\s*$/.exec(faultCode)?.[0] ?? faultCode}: ${faultString}`);
    this.name = "SunatSoapFaultError";
  }

  // Los códigos 0100-0999 son fallas de acceso o del servicio (clave SOL mal
  // escrita, usuario sin perfil, sistema no disponible): SUNAT no evaluó el
  // comprobante, así que se puede reenviar el mismo número una vez resuelto.
  // De 1000 en adelante el problema es el documento.
  get esReintentable(): boolean {
    const codigo = /(\d+)\s*$/.exec(this.faultCode)?.[1];
    if (!codigo) return /server/i.test(this.faultCode);
    return Number(codigo) < 1000;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- forma de fast-xml-parser#parse()
function parsearBody(xmlRespuesta: string): any {
  const parsed = parser.parse(xmlRespuesta);
  const body = parsed?.Envelope?.Body;
  if (!body) {
    throw new Error("La respuesta de SUNAT no tiene la forma de un SOAP Envelope/Body esperada");
  }

  const fault = body.Fault;
  if (fault) {
    throw new SunatSoapFaultError(
      String(fault.faultcode ?? ""),
      String(fault.faultstring ?? "Fault sin detalle"),
    );
  }

  return body;
}

// Respuesta de billService#sendBill: trae el CDR zipeado en base64.
export function extraerApplicationResponse(xmlRespuesta: string): string {
  const body = parsearBody(xmlRespuesta);
  const contenido = body.sendBillResponse?.applicationResponse;
  if (!contenido) {
    throw new Error("La respuesta de sendBill no trae applicationResponse");
  }
  return String(contenido);
}

// Respuesta de billService#sendSummary: trae solo un ticket (procesamiento asíncrono).
export function extraerTicket(xmlRespuesta: string): string {
  const body = parsearBody(xmlRespuesta);
  const ticket = body.sendSummaryResponse?.ticket;
  if (!ticket) {
    throw new Error("La respuesta de sendSummary no trae ticket");
  }
  return String(ticket);
}

export interface StatusRespuesta {
  statusCode: string;
  statusMessage?: string;
  content?: string;
}

// getStatus (consulta por ticket) y getStatusAR (consulta por serie-correlativo,
// antes conocida informalmente como "getStatusCdr") devuelven una forma muy
// parecida — getStatusResponseAR además trae statusMessage.
export function extraerStatus(
  xmlRespuesta: string,
  operacion: "getStatusResponse" | "getStatusResponseAR",
): StatusRespuesta {
  const body = parsearBody(xmlRespuesta);
  const status = body[operacion]?.status;
  if (!status) {
    throw new Error(`La respuesta de ${operacion} no trae status`);
  }
  return {
    statusCode: String(status.statusCode ?? ""),
    statusMessage: status.statusMessage ? String(status.statusMessage) : undefined,
    content: status.content ? String(status.content) : undefined,
  };
}
