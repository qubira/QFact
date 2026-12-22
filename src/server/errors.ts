export class DominioError extends Error {}

export class SerieNoEncontradaError extends DominioError {
  constructor(emisorId: string, tipoComprobante: string, serie: string) {
    super(`No existe una serie activa "${serie}" (${tipoComprobante}) para el emisor ${emisorId}`);
    this.name = "SerieNoEncontradaError";
  }
}

export class DocumentoReferenciaInvalidoError extends DominioError {
  constructor(documentoReferenciaId: string) {
    super(
      `El comprobante referenciado ${documentoReferenciaId} no existe, no es de este emisor, ` +
        `o no está en estado ACEPTADO — una Nota de Crédito/Débito solo puede afectar un comprobante ya aceptado por SUNAT`,
    );
    this.name = "DocumentoReferenciaInvalidoError";
  }
}

export class TenantSuspendidoError extends DominioError {
  constructor(tenantId: string) {
    super(
      `La cuenta ${tenantId} está SUSPENDIDA y no puede emitir comprobantes nuevos. ` +
        `Contacta a QUBIRA para regularizar la cuenta.`,
    );
    this.name = "TenantSuspendidoError";
  }
}

export class LimiteMensualSuperadoError extends DominioError {
  constructor(emisorId: string, anio: number, mes: number) {
    super(
      `El emisor ${emisorId} alcanzó el límite de 500 comprobantes/mes de SEE-SFS en ${mes}/${anio}. ` +
        `Debe migrarse a otra modalidad de emisión antes de seguir emitiendo este mes.`,
    );
    this.name = "LimiteMensualSuperadoError";
  }
}

export class ComprobanteNoPermitidoPorRegimenError extends DominioError {
  constructor(regimen: string, tipoComprobante: string) {
    super(
      `El régimen tributario ${regimen} no permite emitir ${tipoComprobante}. ` +
        (regimen === "NRUS"
          ? "En el Nuevo RUS solo se pueden emitir Boletas de Venta, Notas asociadas a Boletas y Guías de Remisión."
          : "Revisa la configuración del régimen tributario del emisor."),
    );
    this.name = "ComprobanteNoPermitidoPorRegimenError";
  }
}

export class AfectacionIgvNoPermitidaEnRegimenError extends DominioError {
  constructor(regimen: string, codigoAfectacion: string) {
    super(
      `La afectación IGV "${codigoAfectacion}" no está permitida en el régimen ${regimen}. ` +
        `En Nuevo RUS usa Exonerado (20) o Inafecto (30) ya que no discrimina IGV.`,
    );
    this.name = "AfectacionIgvNoPermitidaEnRegimenError";
  }
}

export class ClienteInvalidoParaComprobanteError extends DominioError {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ClienteInvalidoParaComprobanteError";
  }
}

export class CuotasInvalidasError extends DominioError {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "CuotasInvalidasError";
  }
}

export class DocumentoRelacionadoInvalidoError extends DominioError {
  constructor() {
    super("El documento relacionado no existe o no es de este emisor");
    this.name = "DocumentoRelacionadoInvalidoError";
  }
}

export class ComunicacionBajaInvalidaError extends DominioError {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ComunicacionBajaInvalidaError";
  }
}
