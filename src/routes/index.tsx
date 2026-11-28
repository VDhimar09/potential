import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth/index.server";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/sign-in/$", params: { _splat: "" } });
    throw redirect({ to: "/app" });
  },
  component: () => null,
});
