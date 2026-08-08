-- AlterTable
ALTER TABLE "emisor_credenciales_sol" ADD COLUMN     "apiClientIdCifrado" BYTEA,
ADD COLUMN     "apiClientSecretCifrado" BYTEA;

-- AlterTable
ALTER TABLE "guias_remision" ADD COLUMN     "ticket" TEXT;
