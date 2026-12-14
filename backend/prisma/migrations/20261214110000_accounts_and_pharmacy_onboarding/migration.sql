BEGIN;

CREATE TYPE "AccountRole" AS ENUM ('PATIENT', 'PHARMACY', 'ADMIN');

CREATE TABLE "auth_identifiers" (
    "identifier" TEXT NOT NULL PRIMARY KEY,
    "account_id" UUID NOT NULL,
    "role" "AccountRole" NOT NULL
);
CREATE INDEX "auth_identifiers_role_account_id_idx" ON "auth_identifiers"("role", "account_id");

CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL PRIMARY KEY,
    "account_id" UUID NOT NULL,
    "role" "AccountRole" NOT NULL,
    "refresh_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "auth_sessions_role_account_id_idx" ON "auth_sessions"("role", "account_id");
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");
ALTER TABLE "auth_identifiers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_sessions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "users" ADD COLUMN "last_active_at" TIMESTAMPTZ;
ALTER TABLE "pharmacies"
    ADD COLUMN "manager_name" VARCHAR(100),
    ALTER COLUMN "address" DROP NOT NULL,
    ALTER COLUMN "latitude" DROP NOT NULL,
    ALTER COLUMN "longitude" DROP NOT NULL,
    ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "profile_completed_at" TIMESTAMPTZ;
ALTER TABLE "pharmacy_schedule" ADD COLUMN "closes_next_day" BOOLEAN NOT NULL DEFAULT false;

UPDATE "pharmacy_schedule"
SET "closes_next_day" = true
WHERE NOT "is_closed" AND "closing_time" <= "opening_time";
UPDATE "pharmacies" p
SET "profile_completed_at" = p."updated_at"
WHERE trim(p."address") <> '' AND p."latitude" IS NOT NULL AND p."longitude" IS NOT NULL
  AND (SELECT count(*) FROM "pharmacy_schedule" s WHERE s."pharmacy_id" = p."id") = 7;

CREATE FUNCTION normalize_login_phone(phone TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT CASE
    WHEN digits LIKE '00%' THEN '+' || substr(digits, 3)
    WHEN digits LIKE '0%' THEN '+20' || substr(digits, 2)
    ELSE digits
  END
  FROM (SELECT regexp_replace(translate(phone, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
                               '[[:space:]().-]', '', 'g') AS digits) normalized;
$$;

-- A collision stops the migration so no existing account is silently reassigned.
INSERT INTO "auth_identifiers" ("identifier", "account_id", "role")
SELECT 'email:' || lower(trim(email)), id, 'PATIENT'::"AccountRole" FROM "users" WHERE email IS NOT NULL
UNION ALL SELECT 'phone:' || normalize_login_phone(phone), id, 'PATIENT' FROM "users" WHERE phone IS NOT NULL
UNION ALL SELECT 'email:' || lower(trim(email)), id, 'PHARMACY' FROM "pharmacies"
UNION ALL SELECT 'phone:' || normalize_login_phone(phone), id, 'PHARMACY' FROM "pharmacies"
UNION ALL SELECT 'email:' || lower(trim(email)), id, 'ADMIN' FROM "admin_users";

CREATE FUNCTION sync_account_identifiers() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_role "AccountRole" := TG_ARGV[0]::"AccountRole";
  email_value TEXT;
  phone_value TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM "auth_identifiers" WHERE "role" = account_role AND "account_id" = OLD.id;
    DELETE FROM "auth_sessions" WHERE "role" = account_role AND "account_id" = OLD.id;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.email IS NOT DISTINCT FROM OLD.email
       AND (to_jsonb(NEW)->>'phone') IS NOT DISTINCT FROM (to_jsonb(OLD)->>'phone') THEN
      RETURN NEW;
    END IF;
    DELETE FROM "auth_identifiers" WHERE "role" = account_role AND "account_id" = NEW.id;
  END IF;
  email_value := lower(trim(NEW.email));
  phone_value := normalize_login_phone(to_jsonb(NEW)->>'phone');
  IF email_value IS NOT NULL THEN
    INSERT INTO "auth_identifiers" VALUES ('email:' || email_value, NEW.id, account_role);
  END IF;
  IF phone_value IS NOT NULL THEN
    INSERT INTO "auth_identifiers" VALUES ('phone:' || phone_value, NEW.id, account_role);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_patient_identifiers AFTER INSERT OR UPDATE OF email, phone OR DELETE ON "users"
FOR EACH ROW EXECUTE FUNCTION sync_account_identifiers('PATIENT');
CREATE TRIGGER sync_pharmacy_identifiers AFTER INSERT OR UPDATE OF email, phone OR DELETE ON "pharmacies"
FOR EACH ROW EXECUTE FUNCTION sync_account_identifiers('PHARMACY');
CREATE TRIGGER sync_admin_identifiers AFTER INSERT OR UPDATE OF email OR DELETE ON "admin_users"
FOR EACH ROW EXECUTE FUNCTION sync_account_identifiers('ADMIN');

COMMIT;
