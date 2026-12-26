BEGIN;
ALTER TABLE grade_scores ADD COLUMN IF NOT EXISTS max_score real, ADD COLUMN IF NOT EXISTS review jsonb;
UPDATE grade_scores SET max_score = CASE WHEN subject IN ('数学','语文','英语') THEN 150 WHEN subject IN ('物理','化学','生物') THEN 100 END WHERE max_score IS NULL;
COMMIT;
