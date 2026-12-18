-- Each shop gets a code of its own, so the name in the address can repeat.
DROP INDEX "shops_slug_key";
ALTER TABLE "shops" ADD COLUMN "code" TEXT;
-- Shops made before this get one now. It has a letter and a digit, as in lib/slug.ts.
UPDATE "shops" SET "code" = 'b' || translate(substr(md5(random()::text || "id"::text), 1, 4), '01', 'xy') || '7';
ALTER TABLE "shops" ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX "shops_code_key" ON "shops"("code");
