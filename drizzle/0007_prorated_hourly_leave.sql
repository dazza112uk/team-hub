ALTER TABLE people ADD COLUMN work_hours TEXT;
--> statement-breakpoint
ALTER TABLE allowance ADD COLUMN unit TEXT NOT NULL DEFAULT 'days' CHECK(unit IN ('days','hours'));
--> statement-breakpoint
ALTER TABLE allowance ADD COLUMN basis TEXT;
--> statement-breakpoint
ALTER TABLE leave_request ADD COLUMN annual_hours REAL CHECK(annual_hours IS NULL OR annual_hours>0);
--> statement-breakpoint
ALTER TABLE holiday_adjustment ADD COLUMN unit TEXT NOT NULL DEFAULT 'days' CHECK(unit IN ('days','hours'));
--> statement-breakpoint
ALTER TABLE holiday_adjustment ADD COLUMN prior_unit TEXT;
--> statement-breakpoint
ALTER TABLE holiday_adjustment ADD COLUMN basis TEXT;
--> statement-breakpoint
DROP VIEW annual_allowance;
--> statement-breakpoint
CREATE VIEW annual_allowance AS
  SELECT a.person_id,a.year,a.unit,a.basis,a.days AS opening_days,
    COALESCE(SUM(CASE WHEN h.kind='carry_over' THEN h.change_days ELSE 0 END),0) AS carry_over,
    COALESCE(SUM(CASE WHEN h.kind='manual' THEN h.change_days ELSE 0 END),0) AS manual,
    a.days + COALESCE(SUM(h.change_days),0) AS total_days
  FROM allowance a LEFT JOIN holiday_adjustment h
    ON h.person_id=a.person_id AND h.year=a.year AND h.unit=a.unit AND h.kind<>'opening'
  GROUP BY a.person_id,a.year,a.unit,a.basis,a.days;
--> statement-breakpoint
DROP TRIGGER holiday_adjustment_set_opening;
--> statement-breakpoint
CREATE TRIGGER holiday_adjustment_set_opening AFTER INSERT ON holiday_adjustment WHEN NEW.kind='opening' BEGIN
  INSERT INTO allowance(person_id,year,days,unit,basis)
  VALUES(NEW.person_id,NEW.year,NEW.opening_days,NEW.unit,NEW.basis)
  ON CONFLICT(person_id,year) DO UPDATE SET days=excluded.days,unit=excluded.unit,basis=excluded.basis;
END;
