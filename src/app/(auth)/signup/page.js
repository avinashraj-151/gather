import { SignupForm } from "@/components/auth/signup-form";

export const metadata = { title: "Create your organization · Gather" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-display text-3xl leading-[1.05] sm:text-4xl">Create your organization</h1>
      <p className="mt-1.5 mb-5 text-sm text-muted-foreground">
        One account for your team. Create events, publish pages and manage registrations.
      </p>
      <SignupForm />
    </>
  );
}
