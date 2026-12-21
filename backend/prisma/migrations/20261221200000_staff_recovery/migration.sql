ALTER TABLE pharmacies ADD COLUMN reset_hash TEXT, ADD COLUMN reset_until TIMESTAMPTZ;
ALTER TABLE admin_users ADD COLUMN reset_hash TEXT, ADD COLUMN reset_until TIMESTAMPTZ;
