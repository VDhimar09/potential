/*
  Warnings:

  - The values [REVIEWED] on the enum `InterviewStatus` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `blueprintSnapshot` to the `Interview` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "EvidenceStrength" AS ENUM ('strong', 'moderate', 'weak');

-- CreateEnum
CREATE TYPE "EvidenceGapStatus" AS ENUM ('missing', 'partial');

-- CreateEnum
CREATE TYPE "EvidenceGapPriority" AS ENUM ('high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "EvidenceReviewStatus" AS ENUM ('pending', 'accepted', 'edited', 'removed');

-- AlterEnum
BEGIN;
CREATE TYPE "InterviewStatus_new" AS ENUM ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'EVIDENCE_READY', 'UNDER_REVIEW', 'COMPLETED', 'ARCHIVED');
ALTER TABLE "public"."Interview" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Interview" ALTER COLUMN "status" TYPE "InterviewStatus_new" USING ("status"::text::"InterviewStatus_new");
ALTER TYPE "InterviewStatus" RENAME TO "InterviewStatus_old";
ALTER TYPE "InterviewStatus_new" RENAME TO "InterviewStatus";
DROP TYPE "public"."InterviewStatus_old";
ALTER TABLE "Interview" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

-- AlterTable
ALTER TABLE "Interview" ADD COLUMN     "blueprintSnapshot" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "Role" ADD COLUMN     "competencies" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "evidencePlan" JSONB,
ADD COLUMN     "interviewObjectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "keyResponsibilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "roleSummary" TEXT;

-- CreateTable
CREATE TABLE "InterviewTurn" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "turnIndex" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewTurn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL,
    "interviewTurnId" TEXT NOT NULL,
    "competency" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "reasoning" TEXT NOT NULL,
    "strength" "EvidenceStrength" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceGapAnalysis" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "interviewTurnId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "coveredCompetencies" TEXT[],
    "completedObjectives" TEXT[],
    "missingCompetencies" JSONB NOT NULL,
    "incompleteObjectives" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceGapAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceGap" (
    "id" TEXT NOT NULL,
    "evidenceGapAnalysisId" TEXT NOT NULL,
    "capability" TEXT NOT NULL,
    "status" "EvidenceGapStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "suggestedFocus" TEXT NOT NULL,
    "priority" "EvidenceGapPriority" NOT NULL,

    CONSTRAINT "EvidenceGap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUpSuggestion" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "interviewTurnId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "addressesCompetency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FollowUpSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceReview" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "status" "EvidenceReviewStatus" NOT NULL,
    "editedQuote" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvidenceReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InterviewTurn_interviewId_turnIndex_key" ON "InterviewTurn"("interviewId", "turnIndex");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewTurn_id_interviewId_key" ON "InterviewTurn"("id", "interviewId");

-- CreateIndex
CREATE INDEX "Evidence_interviewTurnId_idx" ON "Evidence"("interviewTurnId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceGapAnalysis_interviewTurnId_key" ON "EvidenceGapAnalysis"("interviewTurnId");

-- CreateIndex
CREATE INDEX "EvidenceGapAnalysis_interviewId_createdAt_idx" ON "EvidenceGapAnalysis"("interviewId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceGapAnalysis_interviewTurnId_interviewId_key" ON "EvidenceGapAnalysis"("interviewTurnId", "interviewId");

-- CreateIndex
CREATE INDEX "EvidenceGap_evidenceGapAnalysisId_idx" ON "EvidenceGap"("evidenceGapAnalysisId");

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpSuggestion_interviewTurnId_key" ON "FollowUpSuggestion"("interviewTurnId");

-- CreateIndex
CREATE INDEX "FollowUpSuggestion_interviewId_createdAt_idx" ON "FollowUpSuggestion"("interviewId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpSuggestion_interviewTurnId_interviewId_key" ON "FollowUpSuggestion"("interviewTurnId", "interviewId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceReview_evidenceId_key" ON "EvidenceReview"("evidenceId");

-- AddForeignKey
ALTER TABLE "InterviewTurn" ADD CONSTRAINT "InterviewTurn_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_interviewTurnId_fkey" FOREIGN KEY ("interviewTurnId") REFERENCES "InterviewTurn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceGapAnalysis" ADD CONSTRAINT "EvidenceGapAnalysis_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceGapAnalysis" ADD CONSTRAINT "EvidenceGapAnalysis_interviewTurnId_interviewId_fkey" FOREIGN KEY ("interviewTurnId", "interviewId") REFERENCES "InterviewTurn"("id", "interviewId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceGap" ADD CONSTRAINT "EvidenceGap_evidenceGapAnalysisId_fkey" FOREIGN KEY ("evidenceGapAnalysisId") REFERENCES "EvidenceGapAnalysis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpSuggestion" ADD CONSTRAINT "FollowUpSuggestion_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpSuggestion" ADD CONSTRAINT "FollowUpSuggestion_interviewTurnId_interviewId_fkey" FOREIGN KEY ("interviewTurnId", "interviewId") REFERENCES "InterviewTurn"("id", "interviewId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceReview" ADD CONSTRAINT "EvidenceReview_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
