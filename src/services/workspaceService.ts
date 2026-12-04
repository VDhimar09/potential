/**
 * Workspace provisioning and selection are intentionally not client-callable.
 * The authenticated context guard owns first-workspace bootstrap; invitations,
 * switching, and member management are deferred to later phases.
 */
export {
  getCurrentWorkspaceContext,
  requireWorkspaceContext,
  type WorkspaceContext,
} from "@/lib/auth/workspace-context.server";
