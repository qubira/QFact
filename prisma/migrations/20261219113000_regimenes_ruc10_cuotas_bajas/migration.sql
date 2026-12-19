-- CreateEnum
CREATE TYPE "RegimenTributario" AS ENUM ('NRUS', 'RER', 'RMT', 'RG');

-- AlterTable
ALTER TABLE "emisores"
ADD COLUMN     "regimenTributario" "RegimenTributario" NOT NULL DEFAULT 'RMT',
ADD COLUMN     "categoriaNrus" INTEGER,
ADD COLUMN     "coeficienteRenta" DECIMAL(6,4);

-- AlterTable
ALTER TABLE "comprobantes"
ADD COLUMN     "condicionPago" TEXT NOT NULL DEFAULT 'Contado',
ADD COLUMN     "cuotas" JSONB;

-- CreateTable
CREATE TABLE "comunicaciones_baja" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "comprobanteId" TEXT NOT NULL,
    "identificador" TEXT NOT NULL,
    "correlativoDia" INTEGER NOT NULL,
    "fechaGeneracion" TIMESTAMP(3) NOT NULL,
    "fechaComunicacion" TIMESTAMP(3) NOT NULL,
    "motivo" TEXT NOT NULL,
    "estado" "EstadoComprobante" NOT NULL DEFAULT 'BORRADOR',
    "xmlFirmado" TEXT,
    "ticket" TEXT,
    "cdrXml" BYTEA,
    "cdrCodigoRespuesta" TEXT,
    "cdrDescripcion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comunicaciones_baja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comunicaciones_baja_comprobanteId_idx" ON "comunicaciones_baja"("comprobanteId");

-- CreateIndex
CREATE UNIQUE INDEX "comunicaciones_baja_emisorId_identificador_key" ON "comunicaciones_baja"("emisorId", "identificador");

-- AddForeignKey
ALTER TABLE "comunicaciones_baja" ADD CONSTRAINT "comunicaciones_baja_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comunicaciones_baja" ADD CONSTRAINT "comunicaciones_baja_comprobanteId_fkey" FOREIGN KEY ("comprobanteId") REFERENCES "comprobantes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
