ALTER TABLE prescription_uploads ADD COLUMN deleting_at TIMESTAMPTZ;
CREATE INDEX prescription_cleanup_idx ON prescription_uploads (deleting_at, created_at);
