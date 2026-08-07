-- CreateTable
CREATE TABLE "api_keys" (
    "id" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "claveHash" TEXT NOT NULL,
    "prefijo" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "ultimoUso" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "api_keys_claveHash_key" ON "api_keys"("claveHash");

-- CreateIndex
CREATE INDEX "api_keys_emisorId_idx" ON "api_keys"("emisorId");

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
