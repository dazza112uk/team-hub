ALTER TABLE leave_request ADD COLUMN request_type TEXT NOT NULL DEFAULT 'annual' CHECK(request_type IN ('annual','medical','unpaid'));
--> statement-breakpoint
ALTER TABLE leave_request ADD COLUMN start_minute INTEGER CHECK(start_minute IS NULL OR start_minute BETWEEN 0 AND 1439);
--> statement-breakpoint
ALTER TABLE leave_request ADD COLUMN end_minute INTEGER CHECK(end_minute IS NULL OR end_minute BETWEEN 1 AND 1440);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS leave_approved_calendar ON leave_request(year,start_date,end_date) WHERE status='Approved';
