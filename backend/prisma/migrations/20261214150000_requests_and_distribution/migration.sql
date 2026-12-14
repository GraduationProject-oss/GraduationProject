BEGIN;

-- BE-06: scope Idempotency-Key to the patient. A key never resolves to another patient's request.
DROP INDEX IF EXISTS "drug_requests_idempotency_key_key";
CREATE UNIQUE INDEX "drug_requests_user_id_idempotency_key_key" ON "drug_requests"("user_id", "idempotency_key");
-- DEC-04: a prescription upload can be attached to one request only.
CREATE UNIQUE INDEX "drug_requests_image_public_id_key" ON "drug_requests"("image_public_id");

-- BE-07: the pharmacies a request was distributed to, with the distance measured at distribution time.
CREATE TABLE "request_recipients" (
    "id" UUID NOT NULL PRIMARY KEY,
    "request_id" UUID NOT NULL REFERENCES "drug_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "pharmacy_id" UUID NOT NULL REFERENCES "pharmacies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "distance_meters" INTEGER NOT NULL CHECK ("distance_meters" >= 0),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "request_recipients_request_id_pharmacy_id_key" ON "request_recipients"("request_id", "pharmacy_id");
CREATE INDEX "request_recipients_pharmacy_id_created_at_idx" ON "request_recipients"("pharmacy_id", "created_at");

-- BE-05 / DEC-04: prescription images accepted from a patient, so a request can only attach its owner's upload.
CREATE TABLE "prescription_uploads" (
    "id" UUID NOT NULL PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "public_id" VARCHAR(255) NOT NULL,
    "image_url" VARCHAR(512),
    "storage" VARCHAR(20) NOT NULL CHECK ("storage" IN ('CLOUDINARY', 'LOCAL')),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "prescription_uploads_public_id_key" ON "prescription_uploads"("public_id");
CREATE INDEX "prescription_uploads_user_id_created_at_idx" ON "prescription_uploads"("user_id", "created_at");

-- Same policy as 20261209160000_enable_rls: only the API (table owner) reads these tables.
ALTER TABLE "request_recipients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prescription_uploads" ENABLE ROW LEVEL SECURITY;

COMMIT;
