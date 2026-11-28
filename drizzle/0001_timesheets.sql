CREATE TABLE IF NOT EXISTS time_shift (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  work_date TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT CHECK(ended_at IS NULL OR ended_at>=started_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS time_shift_open ON time_shift(person_id) WHERE ended_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS time_shift_week ON time_shift(work_date,person_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS time_break (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL REFERENCES time_shift(id),
  kind TEXT NOT NULL CHECK(kind IN ('break','lunch')),
  started_at TEXT NOT NULL,
  ended_at TEXT CHECK(ended_at IS NULL OR ended_at>=started_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS time_break_open ON time_break(shift_id) WHERE ended_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS time_break_shift ON time_break(shift_id,started_at);
