-- AlterTable
ALTER TABLE "ClassLevel" ADD COLUMN     "inSignupForm" BOOLEAN NOT NULL DEFAULT false;

-- Existing databases: the sign-up form starts with Class 1 to Class 12 only.
UPDATE "ClassLevel" SET "inSignupForm" = true
WHERE "isCollection" = false
  AND ("slug" ~ '^class-([1-9]|1[0-2])$' OR "name" ~* '^\s*class\s+([1-9]|1[0-2])\s*$');
