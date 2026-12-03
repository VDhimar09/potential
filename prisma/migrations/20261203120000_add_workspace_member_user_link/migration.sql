-- Add stable application-user links without changing or inferring existing
-- workspace membership. Legacy rows remain unlinked until an explicit,
-- separately approved migration/claim flow is available.
ALTER TABLE "User" ADD COLUMN "bootstrapWorkspaceId" TEXT;

ALTER TABLE "WorkspaceMember" ADD COLUMN "userId" TEXT;

CREATE UNIQUE INDEX "User_bootstrapWorkspaceId_key" ON "User"("bootstrapWorkspaceId");

CREATE UNIQUE INDEX "WorkspaceMember_workspaceId_userId_key"
  ON "WorkspaceMember"("workspaceId", "userId");

CREATE INDEX "WorkspaceMember_userId_idx" ON "WorkspaceMember"("userId");

ALTER TABLE "User"
  ADD CONSTRAINT "User_bootstrapWorkspaceId_fkey"
  FOREIGN KEY ("bootstrapWorkspaceId") REFERENCES "Workspace"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WorkspaceMember"
  ADD CONSTRAINT "WorkspaceMember_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
