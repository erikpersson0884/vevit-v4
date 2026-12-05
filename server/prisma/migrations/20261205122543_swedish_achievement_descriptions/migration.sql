UPDATE "Achievement" AS achievement
SET "description" = translated."description",
    "updatedAt" = CURRENT_TIMESTAMP
FROM (VALUES
    ('CHALLANGE_1_OPPONENT', 'Genomfört ditt första vev som utmanare 🎉'),
    ('CHALLANGE_10_OPPONENTS', 'Genomfört 10 vev som utmanare 💪'),
    ('CHALLANGE_100_OPPONENTS', 'Genomfört 100 vev som utmanare 🚀'),
    ('CHALLANGED_BY_1_OPPONENT', 'Genomfört ditt första vev som utmanad'),
    ('CHALLANGED_BY_10_OPPONENTS', 'Genomfört 10 vev som utmanad'),
    ('CHALLANGED_BY_50_OPPONENTS', 'Genomfört 50 vev som utmanad'),
    ('WIN_1_VEV', 'Vunnit ditt första vev'),
    ('WIN_10_VEVS', 'Vunnit 10 vev'),
    ('WIN_50_VEVS', 'Vunnit 50 vev 🏆')
) AS translated("key", "description")
WHERE achievement."key" = translated."key";
