CREATE TABLE IF NOT EXISTS staff_lateness (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  work_date TEXT NOT NULL,
  scheduled_minute INTEGER NOT NULL CHECK(scheduled_minute BETWEEN 0 AND 1439),
  arrival_minute INTEGER NOT NULL CHECK(arrival_minute BETWEEN 0 AND 1439 AND arrival_minute>scheduled_minute),
  shift_id TEXT UNIQUE REFERENCES time_shift(id),
  updated_by TEXT NOT NULL REFERENCES people(id),
  updated_at TEXT NOT NULL,
  UNIQUE(person_id,work_date,scheduled_minute)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS staff_lateness_week ON staff_lateness(work_date,person_id);
