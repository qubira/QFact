export class DominioError extends Error {}

export class SerieNoEncontradaError extends DominioError {
  constructor(emisorId: string, tipoComprobante: string, serie: string) {
    super(`No existe una serie activa "${serie}" (${tipoComprobante}) para el emisor ${emisorId}`);
    this.name = "SerieNoEncontradaError";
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
