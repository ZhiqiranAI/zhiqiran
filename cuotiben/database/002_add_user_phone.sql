ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_source TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_confirmed_at TIMESTAMPTZ;

ALTER TABLE users
  ADD CONSTRAINT users_phone_source_check
  CHECK (phone_source IS NULL OR phone_source IN ('wechat', 'manual'));
