-- Keep the earliest award if older versions recorded duplicates.
DELETE FROM "UserAchievement" AS duplicate
USING "UserAchievement" AS first_award
WHERE duplicate."userId" = first_award."userId"
  AND duplicate."achievementId" = first_award."achievementId"
  AND (duplicate."achievedAt", duplicate."id") > (first_award."achievedAt", first_award."id");

CREATE UNIQUE INDEX "UserAchievement_userId_achievementId_key"
    ON "UserAchievement"("userId", "achievementId");

ALTER TABLE "UserAchievement" DROP CONSTRAINT "UserAchievement_userId_fkey";
ALTER TABLE "UserAchievement" ADD CONSTRAINT "UserAchievement_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "Achievement" SET "name" = 'Fifty Vevs',
    "description" = 'Completed 50 Vevs as challenger 🚀',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'CHALLANGE_50_OPPONENTS';

UPDATE "Achievement" SET "description" = 'Completed your first Vev as challenger 🎉',
    "updatedAt" = CURRENT_TIMESTAMP WHERE "key" = 'CHALLANGE_1_OPPONENT';
UPDATE "Achievement" SET "description" = 'Completed 10 Vevs as challenger 💪',
    "updatedAt" = CURRENT_TIMESTAMP WHERE "key" = 'CHALLANGE_10_OPPONENTS';
UPDATE "Achievement" SET "description" = 'Completed 10 challenges',
    "updatedAt" = CURRENT_TIMESTAMP WHERE "key" = 'CHALLANGED_BY_10_OPPONENTS';
UPDATE "Achievement" SET "description" = 'Completed 50 challenges',
    "updatedAt" = CURRENT_TIMESTAMP WHERE "key" = 'CHALLANGED_BY_50_OPPONENTS';
