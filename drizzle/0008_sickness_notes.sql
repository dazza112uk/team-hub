ALTER TABLE sickness ADD COLUMN notes TEXT NOT NULL DEFAULT '' CHECK(length(notes) <= 1000);
