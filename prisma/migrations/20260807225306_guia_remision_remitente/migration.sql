-- AlterEnum
ALTER TYPE "TipoComprobante" ADD VALUE 'GUIA_REMISION_REMITENTE';

-- CreateTable
CREATE TABLE "guias_remision" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "serieId" TEXT NOT NULL,
    "serie" TEXT NOT NULL,
    "correlativo" INTEGER NOT NULL,
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "motivoTraslado" TEXT NOT NULL,
    "motivoTrasladoDescripcion" TEXT,
    "modalidadTraslado" TEXT NOT NULL,
    "pesoBrutoTotal" DECIMAL(12,3) NOT NULL,
    "pesoBrutoUnidadMedida" TEXT NOT NULL DEFAULT 'KGM',
    "numeroBultos" INTEGER,
    "fechaInicioTraslado" TIMESTAMP(3) NOT NULL,
    "destinatarioTipoDoc" TEXT NOT NULL,
    "destinatarioNumDoc" TEXT NOT NULL,
    "destinatarioRazonSocial" TEXT NOT NULL,
    "partidaUbigeo" TEXT NOT NULL,
    "partidaDireccion" TEXT NOT NULL,
    "llegadaUbigeo" TEXT NOT NULL,
    "llegadaDireccion" TEXT NOT NULL,
    "transportistaTipoDoc" TEXT,
    "transportistaNumDoc" TEXT,
    "transportistaRazonSocial" TEXT,
    "vehiculoPlaca" TEXT,
    "conductorTipoDoc" TEXT,
    "conductorNumDoc" TEXT,
    "conductorNombres" TEXT,
    "documentoRelacionadoId" TEXT,
    "estado" "EstadoComprobante" NOT NULL DEFAULT 'BORRADOR',
    "xmlFirmado" TEXT,
    "hashDigest" TEXT,
    "cdrXml" BYTEA,
    "cdrCodigoRespuesta" TEXT,
    "cdrDescripcion" TEXT,
    "pdfUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guias_remision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guia_remision_items" (
    "id" TEXT NOT NULL,
    "guiaRemisionId" TEXT NOT NULL,
    "numeroItem" INTEGER NOT NULL,
    "codigoProducto" TEXT,
    "descripcion" TEXT NOT NULL,
    "unidadMedida" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "guia_remision_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guia_remision_eventos" (
    "id" TEXT NOT NULL,
    "guiaRemisionId" TEXT NOT NULL,
    "estadoAnterior" "EstadoComprobante",
    "estadoNuevo" "EstadoComprobante" NOT NULL,
    "detalle" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guia_remision_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guias_remision_emisorId_fechaEmision_idx" ON "guias_remision"("emisorId", "fechaEmision");

-- CreateIndex
CREATE INDEX "guias_remision_emisorId_estado_idx" ON "guias_remision"("emisorId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "guias_remision_emisorId_serie_correlativo_key" ON "guias_remision"("emisorId", "serie", "correlativo");

-- CreateIndex
CREATE INDEX "guia_remision_eventos_guiaRemisionId_idx" ON "guia_remision_eventos"("guiaRemisionId");

-- AddForeignKey
ALTER TABLE "guias_remision" ADD CONSTRAINT "guias_remision_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guias_remision" ADD CONSTRAINT "guias_remision_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guias_remision" ADD CONSTRAINT "guias_remision_documentoRelacionadoId_fkey" FOREIGN KEY ("documentoRelacionadoId") REFERENCES "comprobantes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guia_remision_items" ADD CONSTRAINT "guia_remision_items_guiaRemisionId_fkey" FOREIGN KEY ("guiaRemisionId") REFERENCES "guias_remision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guia_remision_eventos" ADD CONSTRAINT "guia_remision_eventos_guiaRemisionId_fkey" FOREIGN KEY ("guiaRemisionId") REFERENCES "guias_remision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
