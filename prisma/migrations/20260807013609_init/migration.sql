-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('PLATFORM_ADMIN', 'TENANT_ADMIN', 'OPERADOR', 'LECTURA');

-- CreateEnum
CREATE TYPE "EstadoTenant" AS ENUM ('ACTIVO', 'SUSPENDIDO');

-- CreateEnum
CREATE TYPE "AmbienteSunat" AS ENUM ('BETA', 'PRODUCCION');

-- CreateEnum
CREATE TYPE "EstadoEmisor" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "TipoComprobante" AS ENUM ('FACTURA', 'BOLETA', 'NOTA_CREDITO', 'NOTA_DEBITO');

-- CreateEnum
CREATE TYPE "EstadoHomologacion" AS ENUM ('PENDIENTE', 'EN_BETA', 'HOMOLOGADO');

-- CreateEnum
CREATE TYPE "EstadoComprobante" AS ENUM ('BORRADOR', 'FIRMADO', 'ENVIADO', 'ACEPTADO', 'RECHAZADO', 'OBSERVADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "EstadoFacturacionUso" AS ENUM ('PENDIENTE', 'FACTURADO');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "nombreComercial" TEXT NOT NULL,
    "emailContacto" TEXT NOT NULL,
    "estado" "EstadoTenant" NOT NULL DEFAULT 'ACTIVO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'OPERADOR',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emisores" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "ruc" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "nombreComercial" TEXT,
    "ubigeo" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "ambienteSunat" "AmbienteSunat" NOT NULL DEFAULT 'BETA',
    "estado" "EstadoEmisor" NOT NULL DEFAULT 'ACTIVO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emisores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emisor_credenciales_sol" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "usuarioSolCifrado" BYTEA NOT NULL,
    "claveSolCifrada" BYTEA NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emisor_credenciales_sol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emisor_certificados" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "pfxCifrado" BYTEA NOT NULL,
    "passwordCifrada" BYTEA NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "entidadCertificadora" TEXT NOT NULL,
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "fechaVencimiento" TIMESTAMP(3) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emisor_certificados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emisor_homologaciones" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "tipoComprobante" "TipoComprobante" NOT NULL,
    "estado" "EstadoHomologacion" NOT NULL DEFAULT 'PENDIENTE',
    "fechaHomologacion" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emisor_homologaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "series" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "tipoComprobante" "TipoComprobante" NOT NULL,
    "serie" TEXT NOT NULL,
    "correlativoActual" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comprobantes" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "serieId" TEXT NOT NULL,
    "tipoComprobante" "TipoComprobante" NOT NULL,
    "serie" TEXT NOT NULL,
    "correlativo" INTEGER NOT NULL,
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "clienteTipoDoc" TEXT NOT NULL,
    "clienteNumDoc" TEXT NOT NULL,
    "clienteRazonSocial" TEXT NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "igv" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "estado" "EstadoComprobante" NOT NULL DEFAULT 'BORRADOR',
    "xmlFirmado" TEXT,
    "hashDigest" TEXT,
    "ticket" TEXT,
    "cdrXml" BYTEA,
    "cdrCodigoRespuesta" TEXT,
    "cdrDescripcion" TEXT,
    "documentoReferenciaId" TEXT,
    "motivoNota" TEXT,
    "pdfUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comprobantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comprobante_items" (
    "id" TEXT NOT NULL,
    "comprobanteId" TEXT NOT NULL,
    "numeroItem" INTEGER NOT NULL,
    "codigoProducto" TEXT,
    "descripcion" TEXT NOT NULL,
    "unidadMedida" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "valorUnitario" DECIMAL(12,3) NOT NULL,
    "precioUnitario" DECIMAL(12,3) NOT NULL,
    "tipoAfectacionIgv" TEXT NOT NULL,
    "igv" DECIMAL(12,2) NOT NULL,
    "totalItem" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "comprobante_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comprobante_eventos" (
    "id" TEXT NOT NULL,
    "comprobanteId" TEXT NOT NULL,
    "estadoAnterior" "EstadoComprobante",
    "estadoNuevo" "EstadoComprobante" NOT NULL,
    "detalle" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comprobante_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conteos_mensuales_emisor" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "cantidadEmitida" INTEGER NOT NULL DEFAULT 0,
    "umbralAlerta" INTEGER NOT NULL DEFAULT 400,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conteos_mensuales_emisor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planes" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "comprobantesIncluidosMes" INTEGER NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "planes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_suscripciones" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'ACTIVA',

    CONSTRAINT "tenant_suscripciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_uso_mensual" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "comprobantesEmitidosTotal" INTEGER NOT NULL DEFAULT 0,
    "estadoFacturacion" "EstadoFacturacionUso" NOT NULL DEFAULT 'PENDIENTE',

    CONSTRAINT "tenant_uso_mensual_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_tenantId_idx" ON "users"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "emisores_ruc_key" ON "emisores"("ruc");

-- CreateIndex
CREATE UNIQUE INDEX "emisor_credenciales_sol_emisorId_key" ON "emisor_credenciales_sol"("emisorId");

-- CreateIndex
CREATE INDEX "emisor_certificados_emisorId_activo_idx" ON "emisor_certificados"("emisorId", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "emisor_homologaciones_emisorId_tipoComprobante_key" ON "emisor_homologaciones"("emisorId", "tipoComprobante");

-- CreateIndex
CREATE UNIQUE INDEX "series_emisorId_tipoComprobante_serie_key" ON "series"("emisorId", "tipoComprobante", "serie");

-- CreateIndex
CREATE INDEX "comprobantes_emisorId_fechaEmision_idx" ON "comprobantes"("emisorId", "fechaEmision");

-- CreateIndex
CREATE INDEX "comprobantes_emisorId_estado_idx" ON "comprobantes"("emisorId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "comprobantes_emisorId_tipoComprobante_serie_correlativo_key" ON "comprobantes"("emisorId", "tipoComprobante", "serie", "correlativo");

-- CreateIndex
CREATE INDEX "comprobante_eventos_comprobanteId_idx" ON "comprobante_eventos"("comprobanteId");

-- CreateIndex
CREATE UNIQUE INDEX "conteos_mensuales_emisor_emisorId_anio_mes_key" ON "conteos_mensuales_emisor"("emisorId", "anio", "mes");

-- CreateIndex
CREATE INDEX "tenant_suscripciones_tenantId_idx" ON "tenant_suscripciones"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_uso_mensual_tenantId_anio_mes_key" ON "tenant_uso_mensual"("tenantId", "anio", "mes");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emisores" ADD CONSTRAINT "emisores_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emisor_credenciales_sol" ADD CONSTRAINT "emisor_credenciales_sol_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emisor_certificados" ADD CONSTRAINT "emisor_certificados_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emisor_homologaciones" ADD CONSTRAINT "emisor_homologaciones_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobantes" ADD CONSTRAINT "comprobantes_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobantes" ADD CONSTRAINT "comprobantes_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobantes" ADD CONSTRAINT "comprobantes_documentoReferenciaId_fkey" FOREIGN KEY ("documentoReferenciaId") REFERENCES "comprobantes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante_items" ADD CONSTRAINT "comprobante_items_comprobanteId_fkey" FOREIGN KEY ("comprobanteId") REFERENCES "comprobantes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante_eventos" ADD CONSTRAINT "comprobante_eventos_comprobanteId_fkey" FOREIGN KEY ("comprobanteId") REFERENCES "comprobantes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteos_mensuales_emisor" ADD CONSTRAINT "conteos_mensuales_emisor_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_suscripciones" ADD CONSTRAINT "tenant_suscripciones_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_suscripciones" ADD CONSTRAINT "tenant_suscripciones_planId_fkey" FOREIGN KEY ("planId") REFERENCES "planes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_uso_mensual" ADD CONSTRAINT "tenant_uso_mensual_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
