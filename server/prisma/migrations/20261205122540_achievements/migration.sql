CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "threshold" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserAchievement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "achievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserAchievement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Achievement_key_key" ON "Achievement"("key");
ALTER TABLE "UserAchievement" ADD CONSTRAINT "UserAchievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UserAchievement" ADD CONSTRAINT "UserAchievement_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Achievement" ("id", "key", "name", "description", "category", "threshold", "updatedAt") VALUES
    (gen_random_uuid()::text, 'CHALLANGE_1_OPPONENT', 'First Vev', 'Booked your first Vev 🎉', 'book_vev', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CHALLANGE_10_OPPONENTS', 'Ten Vevs', 'Booked 10 Vevs 💪', 'book_vev', 10, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CHALLANGE_50_OPPONENTS', 'Hundred Vevs', 'Booked 100 Vevs 🚀', 'book_vev', 50, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CHALLANGED_BY_1_OPPONENT', 'Challenge Accepted', 'Completed your first challenge', 'challenged', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CHALLANGED_BY_10_OPPONENTS', 'Keep It Coming', 'Got challenged 10 times', 'challenged', 10, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'CHALLANGED_BY_50_OPPONENTS', 'Are You Not Entertained?!', 'Got challenged 50 times', 'challenged', 50, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'WIN_1_VEV', 'Winner Winner Chicken Dinner', 'Won a Vev', 'wins', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'WIN_10_VEVS', 'Gladiator', 'Won 10 Vevs', 'wins', 10, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'WIN_50_VEVS', 'Champion', 'Won 50 Vevs 🏆', 'wins', 50, CURRENT_TIMESTAMP);
