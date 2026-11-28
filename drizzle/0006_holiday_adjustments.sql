CREATE TABLE holiday_adjustment (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  year INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('opening','carry_over','manual')),
  change_days REAL NOT NULL,
  total_before REAL,
  total_after REAL NOT NULL,
  opening_days REAL,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES people(id),
  created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX holiday_adjustment_person_year ON holiday_adjustment(person_id,year,kind);
--> statement-breakpoint
CREATE VIEW annual_allowance AS
  SELECT a.person_id,a.year,a.days AS opening_days,
    COALESCE(SUM(CASE WHEN h.kind='carry_over' THEN h.change_days ELSE 0 END),0) AS carry_over,
    COALESCE(SUM(CASE WHEN h.kind='manual' THEN h.change_days ELSE 0 END),0) AS manual,
    a.days + COALESCE(SUM(h.change_days),0) AS total_days
  FROM allowance a LEFT JOIN holiday_adjustment h
    ON h.person_id=a.person_id AND h.year=a.year AND h.kind<>'opening'
  GROUP BY a.person_id,a.year,a.days;
--> statement-breakpoint
CREATE TRIGGER holiday_adjustment_set_opening AFTER INSERT ON holiday_adjustment WHEN NEW.kind='opening' BEGIN
  INSERT INTO allowance(person_id,year,days) VALUES(NEW.person_id,NEW.year,NEW.opening_days)
  ON CONFLICT(person_id,year) DO UPDATE SET days=excluded.days;
END;
