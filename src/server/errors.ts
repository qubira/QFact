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
      `El tenant ${tenantId} está SUSPENDIDO y no puede emitir comprobantes nuevos. ` +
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
