-- AlterEnum
ALTER TYPE "ActionType" ADD VALUE 'SUPPLIER_DEPOSIT';

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN "depositBalance" DOUBLE PRECISION NOT NULL DEFAULT 0.0;

-- CreateTable
CREATE TABLE "SupplierDeposit" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierDeposit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupplierDeposit_supplierId_idx" ON "SupplierDeposit"("supplierId");

-- AddForeignKey
ALTER TABLE "SupplierDeposit" ADD CONSTRAINT "SupplierDeposit_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
