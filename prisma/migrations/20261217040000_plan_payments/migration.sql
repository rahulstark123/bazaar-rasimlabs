-- AlterTable
ALTER TABLE "workspaces" ADD COLUMN "planStores" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "planUntil" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "plan_payments" (
    "orderId" TEXT NOT NULL,
    "wid" INTEGER NOT NULL,
    "plan" TEXT NOT NULL,
    "stores" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "by" TEXT NOT NULL,
    "paymentId" TEXT,
    "paidAt" TIMESTAMPTZ(3),
    "until" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_payments_pkey" PRIMARY KEY ("orderId")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_payments_paymentId_key" ON "plan_payments"("paymentId");

-- CreateIndex
CREATE INDEX "plan_payments_wid_createdAt_idx" ON "plan_payments"("wid", "createdAt");

-- AddForeignKey
ALTER TABLE "plan_payments" ADD CONSTRAINT "plan_payments_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only this app's own connection can read or write. See the first migration.
ALTER TABLE "plan_payments" ENABLE ROW LEVEL SECURITY;
