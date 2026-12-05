UPDATE "Achievement"
SET "key" = 'CHALLANGE_100_OPPONENTS',
    "name" = 'Hundred Vevs',
    "description" = 'Completed 100 Vevs as challenger 🚀',
    "threshold" = 100,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'CHALLANGE_50_OPPONENTS';
