CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, user_id TEXT UNIQUE,
  name TEXT NOT NULL, title TEXT NOT NULL, brand TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','manager','staff')),
  manager_id TEXT REFERENCES people(id), workdays TEXT NOT NULL DEFAULT '12345',
  active INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS policy (
  id INTEGER PRIMARY KEY CHECK(id=1), first_month INTEGER NOT NULL,
  closed_dates TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS allowance (
  person_id TEXT NOT NULL REFERENCES people(id), year INTEGER NOT NULL,
  days REAL NOT NULL CHECK(days>=0), PRIMARY KEY(person_id,year)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS leave_request (
  id TEXT PRIMARY KEY, person_id TEXT NOT NULL REFERENCES people(id),
  start_date TEXT NOT NULL, end_date TEXT NOT NULL, year INTEGER NOT NULL,
  days REAL NOT NULL CHECK(days>0), portion TEXT NOT NULL, note TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Pending','Approved','Declined','Cancelled')),
  created_at TEXT NOT NULL, decided_by TEXT REFERENCES people(id), decided_at TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS leave_person ON leave_request(person_id,year,status);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS sickness (
  id TEXT PRIMARY KEY, person_id TEXT NOT NULL REFERENCES people(id),
  start_date TEXT NOT NULL, end_date TEXT, return_date TEXT,
  updated_by TEXT NOT NULL REFERENCES people(id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sickness_person ON sickness(person_id,start_date);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS check_in (
  id TEXT PRIMARY KEY, person_id TEXT NOT NULL REFERENCES people(id),
  meeting_date TEXT NOT NULL, subject TEXT NOT NULL, summary TEXT NOT NULL,
  actions TEXT NOT NULL, follow_up TEXT, shared INTEGER NOT NULL,
  updated_by TEXT NOT NULL REFERENCES people(id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS check_in_person ON check_in(person_id,meeting_date);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS document (
  id TEXT PRIMARY KEY, person_id TEXT REFERENCES people(id), title TEXT NOT NULL,
  category TEXT NOT NULL, filename TEXT NOT NULL, bytes INTEGER NOT NULL,
  shared INTEGER NOT NULL, uploaded_at TEXT NOT NULL,
  uploaded_by TEXT NOT NULL REFERENCES people(id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS document_person ON document(person_id);
