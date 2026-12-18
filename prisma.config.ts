import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// The Prisma CLI does not read .env.local by itself.
loadEnv({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  // Table changes use the session connection. The app itself uses DATABASE_URL.
  datasource: { url: process.env.DIRECT_URL ?? "" },
});
