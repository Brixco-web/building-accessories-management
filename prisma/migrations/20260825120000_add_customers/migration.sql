-- CreateEnum
CREATE TYPE "PaymentType" AS ENUM ('FULL', 'PARTIAL', 'CREDIT');

-- AlterEnum
ALTER TYPE "ActionType" ADD VALUE 'CUSTOMER_CREATED';
ALTER TYPE "ActionType" ADD VALUE 'CUSTOMER_EDITED';
ALTER TYPE "ActionType" ADD VALUE 'CUSTOMER_DELETED';
ALTER TYPE "ActionType" ADD VALUE 'CUSTOMER_PAYMENT';

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "notes" TEXT,
    "balanceOwed" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerCredit" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "saleReference" TEXT NOT NULL,
    "saleTotal" DOUBLE PRECISION NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "amountOwed" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "paymentType" "PaymentType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerCredit_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "StockOut" ADD COLUMN "customerId" TEXT;

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");
CREATE UNIQUE INDEX "CustomerCredit_saleReference_key" ON "CustomerCredit"("saleReference");
CREATE INDEX "CustomerCredit_customerId_idx" ON "CustomerCredit"("customerId");
CREATE INDEX "CustomerCredit_saleReference_idx" ON "CustomerCredit"("saleReference");
CREATE INDEX "StockOut_customerId_idx" ON "StockOut"("customerId");

-- AddForeignKey
ALTER TABLE "CustomerCredit" ADD CONSTRAINT "CustomerCredit_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockOut" ADD CONSTRAINT "StockOut_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
