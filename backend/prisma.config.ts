import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma CLI (migrate, db seed, studio) uses the DIRECT connection: Supabase's session
// connection on port 5432. The running app uses DATABASE_URL (the pooled connection) — see src/config/prisma.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Keep `npm ci`/`prisma generate` usable before a local .env exists.
    // Migrations can override this with DIRECT_URL (or DATABASE_URL).
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
