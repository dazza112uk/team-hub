ALTER TABLE time_shift ADD COLUMN correction_id TEXT;
--> statement-breakpoint
DROP INDEX time_shift_open;
--> statement-breakpoint
CREATE UNIQUE INDEX time_shift_open ON time_shift(person_id) WHERE ended_at IS NULL AND correction_id IS NULL;
--> statement-breakpoint
CREATE TABLE time_week (
  person_id TEXT NOT NULL REFERENCES people(id),
  week_start TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  approved_by TEXT REFERENCES people(id),
  approved_at TEXT,
  snapshot TEXT,
  PRIMARY KEY(person_id,week_start)
);
--> statement-breakpoint
CREATE TABLE time_issue (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  work_date TEXT NOT NULL,
  shift_id TEXT REFERENCES time_shift(id),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Corrected','Declined')),
  resolved_by TEXT REFERENCES people(id),
  resolved_at TEXT,
  resolution TEXT
);
--> statement-breakpoint
CREATE INDEX time_issue_week ON time_issue(person_id,work_date,status);
--> statement-breakpoint
CREATE UNIQUE INDEX time_issue_pending ON time_issue(person_id,work_date,COALESCE(shift_id,'')) WHERE status='Pending' ;
--> statement-breakpoint
CREATE TABLE time_correction (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL,
  person_id TEXT NOT NULL REFERENCES people(id),
  work_date TEXT NOT NULL,
  actor_id TEXT NOT NULL REFERENCES people(id),
  created_at TEXT NOT NULL,
  reason TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT NOT NULL,
  issue_id TEXT REFERENCES time_issue(id)
);
--> statement-breakpoint
CREATE INDEX time_correction_shift ON time_correction(shift_id,created_at);
--> statement-breakpoint
CREATE VIEW reviewed_shift AS
  SELECT s.id,s.person_id,s.work_date,s.correction_id,
    CASE WHEN c.id IS NULL THEN s.started_at ELSE json_extract(c.after_json,'$.started_at') END AS started_at,
    CASE WHEN c.id IS NULL THEN s.ended_at ELSE json_extract(c.after_json,'$.ended_at') END AS ended_at
  FROM time_shift s LEFT JOIN time_correction c ON c.id=s.correction_id;
--> statement-breakpoint
CREATE VIEW reviewed_break AS
  SELECT b.id,b.shift_id,b.kind,b.started_at,b.ended_at FROM time_break b
    JOIN time_shift s ON s.id=b.shift_id WHERE s.correction_id IS NULL
  UNION ALL
  SELECT c.id || ':' || j.key,c.shift_id,json_extract(j.value,'$.kind'),
    json_extract(j.value,'$.started_at'),json_extract(j.value,'$.ended_at')
  FROM time_shift s JOIN time_correction c ON c.id=s.correction_id, json_each(c.after_json,'$.breaks') j;
--> statement-breakpoint
CREATE TRIGGER time_shift_insert_week AFTER INSERT ON time_shift BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=NEW.person_id AND week_start=date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES (NEW.person_id,date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_shift_update_week AFTER UPDATE ON time_shift BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=NEW.person_id AND week_start=date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES (NEW.person_id,date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_break_insert_week AFTER INSERT ON time_break BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=(SELECT person_id FROM time_shift WHERE id=NEW.shift_id) AND week_start=date((SELECT work_date FROM time_shift WHERE id=NEW.shift_id),'-' || ((CAST(strftime('%w',(SELECT work_date FROM time_shift WHERE id=NEW.shift_id)) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES ((SELECT person_id FROM time_shift WHERE id=NEW.shift_id),date((SELECT work_date FROM time_shift WHERE id=NEW.shift_id),'-' || ((CAST(strftime('%w',(SELECT work_date FROM time_shift WHERE id=NEW.shift_id)) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_break_update_week AFTER UPDATE ON time_break BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=(SELECT person_id FROM time_shift WHERE id=NEW.shift_id) AND week_start=date((SELECT work_date FROM time_shift WHERE id=NEW.shift_id),'-' || ((CAST(strftime('%w',(SELECT work_date FROM time_shift WHERE id=NEW.shift_id)) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES ((SELECT person_id FROM time_shift WHERE id=NEW.shift_id),date((SELECT work_date FROM time_shift WHERE id=NEW.shift_id),'-' || ((CAST(strftime('%w',(SELECT work_date FROM time_shift WHERE id=NEW.shift_id)) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_issue_insert_week AFTER INSERT ON time_issue BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=NEW.person_id AND week_start=date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES (NEW.person_id,date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_issue_update_week AFTER UPDATE ON time_issue BEGIN
  SELECT RAISE(ABORT,'Timesheet week is approved')
    WHERE EXISTS(SELECT 1 FROM time_week WHERE person_id=NEW.person_id AND week_start=date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days') AND approved_at IS NOT NULL);
  INSERT INTO time_week(person_id,week_start,revision) VALUES (NEW.person_id,date(NEW.work_date,'-' || ((CAST(strftime('%w',NEW.work_date) AS INTEGER)+6)%7) || ' days'),1)
    ON CONFLICT(person_id,week_start) DO UPDATE SET revision=revision+1;
END;
--> statement-breakpoint
CREATE TRIGGER time_correction_apply AFTER INSERT ON time_correction BEGIN
  INSERT INTO time_shift(id,person_id,work_date,started_at,ended_at,correction_id)
    SELECT NEW.shift_id,NEW.person_id,NEW.work_date,json_extract(NEW.after_json,'$.started_at'),
      json_extract(NEW.after_json,'$.ended_at'),NEW.id
    WHERE NEW.before_json IS NULL;
  UPDATE time_shift SET correction_id=NEW.id WHERE id=NEW.shift_id AND NEW.before_json IS NOT NULL;
  UPDATE time_issue SET status='Corrected',resolved_by=NEW.actor_id,resolved_at=NEW.created_at,resolution=NEW.reason
    WHERE status='Pending' AND person_id=NEW.person_id AND (id=NEW.issue_id OR shift_id=NEW.shift_id);
END;
--> statement-breakpoint
INSERT INTO time_week(person_id,week_start,revision)
SELECT DISTINCT person_id,date(work_date,'-' || ((CAST(strftime('%w',work_date) AS INTEGER)+6)%7) || ' days'),1
FROM time_shift;
