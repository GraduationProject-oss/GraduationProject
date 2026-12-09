-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'RESPONDED', 'RESERVED', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResponseStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'SELECTED');

-- CreateEnum
CREATE TYPE "RecipientType" AS ENUM ('USER', 'PHARMACY');

-- CreateEnum
CREATE TYPE "OwnerType" AS ENUM ('USER', 'PHARMACY', 'ADMIN');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('PUSH', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('WEB', 'ANDROID', 'IOS');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'SUPPORT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255),
    "phone" VARCHAR(20),
    "password_hash" TEXT,
    "google_sub" VARCHAR(255),
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "locale" VARCHAR(10) NOT NULL DEFAULT 'ar-EG',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Africa/Cairo',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pharmacies" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "whatsapp" VARCHAR(20),
    "password_hash" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "rating" DECIMAL(2,1) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "credentials_sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pharmacies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pharmacy_schedule" (
    "id" UUID NOT NULL,
    "pharmacy_id" UUID NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "opening_time" TIME(0),
    "closing_time" TIME(0),
    "is_closed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "pharmacy_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drug_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "drug_name" VARCHAR(255) NOT NULL,
    "corrected_drug_name" VARCHAR(255),
    "dictionary_id" UUID,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "request_latitude" DECIMAL(10,8) NOT NULL,
    "request_longitude" DECIMAL(11,8) NOT NULL,
    "image_url" VARCHAR(512),
    "image_public_id" VARCHAR(255),
    "idempotency_key" VARCHAR(100),
    "selected_pharmacy_id" UUID,
    "selected_response_id" UUID,
    "first_response_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "completed_at" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,

    CONSTRAINT "drug_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pharmacy_responses" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "pharmacy_id" UUID NOT NULL,
    "reservation_minutes" SMALLINT NOT NULL,
    "responded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "is_selected" BOOLEAN NOT NULL DEFAULT false,
    "status" "ResponseStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "pharmacy_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "pharmacy_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipient_type" "RecipientType" NOT NULL,
    "recipient_id" UUID NOT NULL,
    "request_id" UUID,
    "channel" "NotificationChannel" NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" UUID NOT NULL,
    "owner_type" "OwnerType" NOT NULL,
    "owner_id" UUID NOT NULL,
    "token" VARCHAR(512) NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "user_agent" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drug_dictionary" (
    "id" UUID NOT NULL,
    "drug_name" VARCHAR(255) NOT NULL,
    "normalized_name" VARCHAR(255) NOT NULL,
    "source" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drug_dictionary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_sub_key" ON "users"("google_sub");

-- CreateIndex
CREATE UNIQUE INDEX "pharmacies_email_key" ON "pharmacies"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pharmacies_phone_key" ON "pharmacies"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "pharmacy_schedule_pharmacy_id_day_of_week_key" ON "pharmacy_schedule"("pharmacy_id", "day_of_week");

-- CreateIndex
CREATE UNIQUE INDEX "drug_requests_idempotency_key_key" ON "drug_requests"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "drug_requests_selected_response_id_key" ON "drug_requests"("selected_response_id");

-- CreateIndex
CREATE INDEX "drug_requests_user_id_created_at_idx" ON "drug_requests"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "drug_requests_status_idx" ON "drug_requests"("status");

-- CreateIndex
CREATE INDEX "pharmacy_responses_status_expires_at_idx" ON "pharmacy_responses"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "pharmacy_responses_request_id_pharmacy_id_key" ON "pharmacy_responses"("request_id", "pharmacy_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_request_id_key" ON "reviews"("request_id");

-- CreateIndex
CREATE INDEX "notifications_recipient_type_recipient_id_created_at_idx" ON "notifications"("recipient_type", "recipient_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_recipient_type_recipient_id_request_id_channe_key" ON "notifications"("recipient_type", "recipient_id", "request_id", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_owner_type_owner_id_idx" ON "device_tokens"("owner_type", "owner_id");

-- CreateIndex
CREATE INDEX "drug_dictionary_normalized_name_idx" ON "drug_dictionary"("normalized_name");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- AddForeignKey
ALTER TABLE "pharmacy_schedule" ADD CONSTRAINT "pharmacy_schedule_pharmacy_id_fkey" FOREIGN KEY ("pharmacy_id") REFERENCES "pharmacies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drug_requests" ADD CONSTRAINT "drug_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drug_requests" ADD CONSTRAINT "drug_requests_dictionary_id_fkey" FOREIGN KEY ("dictionary_id") REFERENCES "drug_dictionary"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drug_requests" ADD CONSTRAINT "drug_requests_selected_pharmacy_id_fkey" FOREIGN KEY ("selected_pharmacy_id") REFERENCES "pharmacies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drug_requests" ADD CONSTRAINT "drug_requests_selected_response_id_fkey" FOREIGN KEY ("selected_response_id") REFERENCES "pharmacy_responses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pharmacy_responses" ADD CONSTRAINT "pharmacy_responses_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "drug_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pharmacy_responses" ADD CONSTRAINT "pharmacy_responses_pharmacy_id_fkey" FOREIGN KEY ("pharmacy_id") REFERENCES "pharmacies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_pharmacy_id_fkey" FOREIGN KEY ("pharmacy_id") REFERENCES "pharmacies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "drug_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "drug_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Constraints Prisma cannot express (delivery-plan/erd.md)
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "pharmacy_responses" ADD CONSTRAINT "pharmacy_responses_minutes_check" CHECK ("reservation_minutes" IN (30, 60, 120, 240, 1440));
ALTER TABLE "pharmacy_schedule" ADD CONSTRAINT "pharmacy_schedule_day_check" CHECK ("day_of_week" BETWEEN 0 AND 6);
ALTER TABLE "pharmacy_schedule" ADD CONSTRAINT "pharmacy_schedule_hours_check" CHECK ("is_closed" OR ("opening_time" IS NOT NULL AND "closing_time" IS NOT NULL));
ALTER TABLE "users" ADD CONSTRAINT "users_identifier_check" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL OR "google_sub" IS NOT NULL);
