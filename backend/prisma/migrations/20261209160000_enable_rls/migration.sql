-- Supabase exposes the public schema through its auto-generated REST API (PostgREST).
-- Pharma Finder never uses that API: every read and write goes through the Express service,
-- which connects as the database owner and is not affected by RLS.
-- Enabling RLS with no policies blocks the anon/authenticated keys from reading or writing these tables.
ALTER TABLE "users"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pharmacies"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pharmacy_schedule"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "drug_requests"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pharmacy_responses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reviews"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_tokens"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "drug_dictionary"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admin_users"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "system_settings"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
