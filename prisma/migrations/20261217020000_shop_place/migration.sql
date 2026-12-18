-- What the shop sells in the owner's words, and where it is.
ALTER TABLE "shops" ADD COLUMN "otherType" TEXT,
ADD COLUMN "country" CHAR(2) NOT NULL DEFAULT 'IN',
ADD COLUMN "state" TEXT NOT NULL DEFAULT '';
