"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/actions/auth";
import { loginSchema } from "@/lib/validations/auth";
import { FormField } from "./form-field";
import { PasswordInput } from "./password-input";

export function LoginForm({ next = "" }) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const onSubmit = handleSubmit((values) => {
    const formData = new FormData();
    formData.append("email", values.email);
    formData.append("password", values.password);
    formData.append("next", next);

    startTransition(async () => {
      const result = await login(formData); // redirects on success
      if (!result) return;
      const fieldErrors = Object.entries(result.fieldErrors ?? {});
      fieldErrors.forEach(([field, messages]) => setError(field, { message: messages[0] }));
      toast.error(result.message ?? fieldErrors[0]?.[1][0] ?? "Something went wrong");
    });
  }, (formErrors) => toast.error((formErrors.email ?? formErrors.password).message));

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormField id="email" label="Email" error={errors.email?.message}>
        {(fieldProps) => <Input {...fieldProps} {...register("email")} type="email" autoComplete="email" placeholder="team@techfest.org" />}
      </FormField>

      <FormField id="password" label="Password" error={errors.password?.message}>
        {(fieldProps) => <PasswordInput {...fieldProps} {...register("password")} autoComplete="current-password" />}
      </FormField>

      <Button type="submit" size="lg" disabled={isPending} className="h-12 w-full rounded-full text-base">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" data-icon="inline-start" />
            Logging in...
          </>
        ) : (
          <>
            Log in <ArrowRight data-icon="inline-end" />
          </>
        )}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        New to Gather?{" "}
        <Link href="/signup" className="font-medium text-primary hover:underline">
          Create an organization
        </Link>
      </p>
    </form>
  );
}
