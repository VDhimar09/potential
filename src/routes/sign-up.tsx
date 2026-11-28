import { SignUp } from "@clerk/tanstack-react-start";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
  head: () => ({ meta: [{ title: "Create account — Potential" }] }),
});

function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl text-foreground">Create your Potential account</h1>
          <p className="mt-2 text-sm text-muted-foreground">Create an account to get started.</p>
        </div>
        <div className="flex justify-center">
          <SignUp routing="hash" />
        </div>
      </div>
    </main>
  );
}
