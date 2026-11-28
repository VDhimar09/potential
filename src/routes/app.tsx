import { UserButton } from "@clerk/tanstack-react-start";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/potential/AppShell";
import { getCurrentUser } from "@/lib/auth/index.server";
import { candidateService } from "@/services/candidateService";
import { workspaceService } from "@/services/workspaceService";

export const Route = createFileRoute("/app")({
  component: AppLayout,
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/sign-in" });
    const workspace = await workspaceService.getOrCreateDefaultWorkspace();
    return { workspaceId: workspace.id, user };
  },
  loader: async ({ context }) => {
    const candidates = await candidateService.listCandidates({
      workspaceId: context.workspaceId,
    });
    return { recentCandidates: candidates.slice(0, 5) };
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: "Potential — Workspace" },
      { name: "description", content: "A calm, evidence-first workspace for hiring teams." },
      { property: "og:title", content: "Potential — Workspace" },
      { property: "og:description", content: "A calm, evidence-first workspace for hiring teams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function AppLayout() {
  const { recentCandidates } = Route.useLoaderData();
  return (
    <>
      <div className="fixed right-5 top-4 z-50">
        <UserButton afterSignOutUrl="/sign-in" />
      </div>
      <AppShell recentCandidates={recentCandidates} />
    </>
  );
}
