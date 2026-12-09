import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma CLI (migrate, db seed, studio) uses the DIRECT connection: Supabase's session
// connection on port 5432. The running app uses DATABASE_URL (the pooled connection) — see src/config/prisma.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
