-- DropIndex
DROP INDEX "shops_wid_id_key";

-- AlterTable
ALTER TABLE "shops" DROP CONSTRAINT "shops_pkey",
ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "area" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "delivery" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "fee" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "freeFrom" BIGINT,
ADD COLUMN     "hidden" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "hours" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "live" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "look" JSONB,
ADD COLUMN     "minimum" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "paused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "pickup" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tagline" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT USING ('h' || "id"),
ALTER COLUMN "type" SET DEFAULT '',
ADD CONSTRAINT "shops_pkey" PRIMARY KEY ("wid", "id");
DROP SEQUENCE IF EXISTS "shops_id_seq";

-- AlterTable
ALTER TABLE "workspaces" ADD COLUMN     "nextId" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "pay" JSONB,
ADD COLUMN     "plan" TEXT NOT NULL DEFAULT 'free',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;

-- Shops made before this keep their number, so new rows start after it.
UPDATE "workspaces" SET "nextId" = "top"."id" + 1 FROM (SELECT "wid", max(substr("id", 2)::int) AS "id" FROM "shops" GROUP BY "wid") AS "top" WHERE "top"."wid" = "workspaces"."wid";

-- CreateTable
CREATE TABLE "products" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "gst" INTEGER NOT NULL,
    "hsn" TEXT NOT NULL,
    "photos" TEXT[],
    "about" JSONB NOT NULL,
    "lowAt" INTEGER NOT NULL,
    "batch" TEXT NOT NULL,
    "expiry" DATE,

    CONSTRAINT "products_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "variants" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "barcode" TEXT NOT NULL,
    "mrp" BIGINT,
    "price" BIGINT NOT NULL,
    "cost" BIGINT,

    CONSTRAINT "variants_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "stock_entries" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "change" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "stock_entries_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "sales" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "discount" BIGINT NOT NULL,
    "fee" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "paid" JSONB NOT NULL,
    "customerId" TEXT,
    "orderId" TEXT,
    "returnOf" TEXT,
    "cancelled" JSONB,
    "reason" TEXT NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "customers" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "opening" BIGINT NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "customer_payments" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "mode" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "cancelled" JSONB,

    CONSTRAINT "customer_payments_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "web_orders" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "token" UUID NOT NULL DEFAULT gen_random_uuid(),
    "number" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "way" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "payment" TEXT NOT NULL,
    "paid" BOOLEAN NOT NULL,
    "lines" JSONB NOT NULL,
    "fee" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "steps" JSONB NOT NULL,

    CONSTRAINT "web_orders_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "transfers" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "loss" TEXT,
    "reason" TEXT NOT NULL,
    "ended" JSONB,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "vendors" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "gstin" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "productIds" TEXT[],
    "termDays" INTEGER NOT NULL,
    "opening" BIGINT NOT NULL,
    "upi" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "ifsc" TEXT NOT NULL,
    "note" TEXT NOT NULL,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "expected" DATE,
    "note" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "stage" TEXT NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "purchase_bills" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "orderId" TEXT,
    "date" DATE NOT NULL,
    "due" DATE NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "gstMode" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "charges" BIGINT NOT NULL,
    "discount" BIGINT NOT NULL,
    "roundOff" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "photo" TEXT,
    "note" TEXT NOT NULL,
    "cancelled" JSONB,

    CONSTRAINT "purchase_bills_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "vendor_payments" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "billId" TEXT,
    "date" DATE NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "by" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "mode" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "cancelled" JSONB,

    CONSTRAINT "vendor_payments_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "staff" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "shopIds" TEXT[],
    "seesCost" BOOLEAN NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "pay_accounts" (
    "wid" INTEGER NOT NULL,
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "upi" TEXT NOT NULL,
    "photo" TEXT,
    "shopIds" TEXT[],

    CONSTRAINT "pay_accounts_pkey" PRIMARY KEY ("wid","id")
);

-- CreateTable
CREATE TABLE "saved_requests" (
    "wid" INTEGER NOT NULL,
    "key" UUID NOT NULL,
    "resultId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_requests_pkey" PRIMARY KEY ("wid","key")
);

-- CreateIndex
CREATE INDEX "variants_wid_productId_idx" ON "variants"("wid", "productId");

-- CreateIndex
CREATE INDEX "stock_entries_wid_variantId_shopId_idx" ON "stock_entries"("wid", "variantId", "shopId");

-- CreateIndex
CREATE INDEX "stock_entries_wid_shopId_idx" ON "stock_entries"("wid", "shopId");

-- CreateIndex
CREATE INDEX "sales_wid_at_idx" ON "sales"("wid", "at");

-- CreateIndex
CREATE INDEX "sales_wid_shopId_idx" ON "sales"("wid", "shopId");

-- CreateIndex
CREATE INDEX "sales_wid_customerId_idx" ON "sales"("wid", "customerId");

-- CreateIndex
CREATE INDEX "sales_wid_returnOf_idx" ON "sales"("wid", "returnOf");

-- CreateIndex
CREATE INDEX "customer_payments_wid_customerId_idx" ON "customer_payments"("wid", "customerId");

-- CreateIndex
CREATE INDEX "customer_payments_wid_shopId_idx" ON "customer_payments"("wid", "shopId");

-- CreateIndex
CREATE UNIQUE INDEX "web_orders_token_key" ON "web_orders"("token");

-- CreateIndex
CREATE INDEX "web_orders_wid_shopId_idx" ON "web_orders"("wid", "shopId");

-- CreateIndex
CREATE INDEX "web_orders_wid_status_idx" ON "web_orders"("wid", "status");

-- CreateIndex
CREATE INDEX "transfers_wid_fromId_idx" ON "transfers"("wid", "fromId");

-- CreateIndex
CREATE INDEX "transfers_wid_toId_idx" ON "transfers"("wid", "toId");

-- CreateIndex
CREATE INDEX "purchase_orders_wid_vendorId_idx" ON "purchase_orders"("wid", "vendorId");

-- CreateIndex
CREATE INDEX "purchase_orders_wid_shopId_idx" ON "purchase_orders"("wid", "shopId");

-- CreateIndex
CREATE INDEX "purchase_bills_wid_vendorId_idx" ON "purchase_bills"("wid", "vendorId");

-- CreateIndex
CREATE INDEX "purchase_bills_wid_shopId_idx" ON "purchase_bills"("wid", "shopId");

-- CreateIndex
CREATE INDEX "vendor_payments_wid_vendorId_idx" ON "vendor_payments"("wid", "vendorId");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variants" ADD CONSTRAINT "variants_wid_productId_fkey" FOREIGN KEY ("wid", "productId") REFERENCES "products"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_wid_variantId_fkey" FOREIGN KEY ("wid", "variantId") REFERENCES "variants"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_wid_customerId_fkey" FOREIGN KEY ("wid", "customerId") REFERENCES "customers"("wid", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_wid_customerId_fkey" FOREIGN KEY ("wid", "customerId") REFERENCES "customers"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_orders" ADD CONSTRAINT "web_orders_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_wid_fromId_fkey" FOREIGN KEY ("wid", "fromId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_wid_toId_fkey" FOREIGN KEY ("wid", "toId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_wid_vendorId_fkey" FOREIGN KEY ("wid", "vendorId") REFERENCES "vendors"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_bills" ADD CONSTRAINT "purchase_bills_wid_shopId_fkey" FOREIGN KEY ("wid", "shopId") REFERENCES "shops"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_bills" ADD CONSTRAINT "purchase_bills_wid_vendorId_fkey" FOREIGN KEY ("wid", "vendorId") REFERENCES "vendors"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_wid_vendorId_fkey" FOREIGN KEY ("wid", "vendorId") REFERENCES "vendors"("wid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pay_accounts" ADD CONSTRAINT "pay_accounts_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_requests" ADD CONSTRAINT "saved_requests_wid_fkey" FOREIGN KEY ("wid") REFERENCES "workspaces"("wid") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only this app's own connection can read or write. See the first migration.
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "variants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stock_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "web_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transfers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "vendors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_bills" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "vendor_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pay_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saved_requests" ENABLE ROW LEVEL SECURITY;
