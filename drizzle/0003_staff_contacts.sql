ALTER TABLE people ADD COLUMN start_date TEXT;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS staff_contact (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  phone TEXT NOT NULL DEFAULT '',
  personal_email TEXT NOT NULL DEFAULT '',
  home_address TEXT NOT NULL DEFAULT '',
  emergency_name TEXT NOT NULL DEFAULT '',
  emergency_relationship TEXT NOT NULL DEFAULT '',
  emergency_phone TEXT NOT NULL DEFAULT ''
);
