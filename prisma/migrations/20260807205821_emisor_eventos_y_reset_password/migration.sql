-- AlterTable
ALTER TABLE "users" ADD COLUMN     "debeCambiarPassword" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "emisor_eventos" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "detalle" JSONB,
    "actorEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emisor_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "emisor_eventos_emisorId_idx" ON "emisor_eventos"("emisorId");

-- AddForeignKey
ALTER TABLE "emisor_eventos" ADD CONSTRAINT "emisor_eventos_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
