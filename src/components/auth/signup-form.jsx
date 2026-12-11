"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { signup } from "@/lib/actions/auth";
import { signupSchema, validateLogo } from "@/lib/validations/auth";
import { FormField } from "./form-field";
import { LogoDropzone } from "./logo-dropzone";
import { PasswordInput } from "./password-input";

const DESCRIPTION_MAX = 500;

const PASSWORD_RULES = [
  { label: "8+ characters", test: (v) => v.length >= 8 },
  { label: "A letter", test: (v) => /[A-Za-z]/.test(v) },
  { label: "A number", test: (v) => /[0-9]/.test(v) },
];

export function SignupForm() {
  const [isPending, startTransition] = useTransition();
  const [logo, setLogo] = useState(null); // { file, url } where url is a local preview
  const [logoError, setLogoError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", description: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // useWatch re-renders only when these two fields change (for the checklist and counter).
  const password = useWatch({ control, name: "password" }) ?? "";
  const description = useWatch({ control, name: "description" }) ?? "";

  // Free the old preview URL whenever the logo changes, and on unmount.
  useEffect(() => () => logo && URL.revokeObjectURL(logo.url), [logo]);

  function selectLogo(file) {
    const error = validateLogo(file);
    setLogoError(error);
    if (error) {
      toast.error(error);
      return;
    }
    setLogo({ file, url: URL.createObjectURL(file) });
  }

  const onValid = (values) => {
    const formData = new FormData();
    Object.entries(values).forEach(([key, value]) => formData.append(key, value));
    if (logo) formData.append("logo", logo.file);

    startTransition(async () => {
      // On success the server action redirects to /dashboard and never returns.
      const result = await signup(formData);
      if (!result) return;

      const fieldErrors = Object.entries(result.fieldErrors ?? {});
      fieldErrors.forEach(([field, messages]) => {
        if (field === "logo") setLogoError(messages[0]);
        else setError(field, { message: messages[0] }, { shouldFocus: true });
      });

      if (result.tone === "success") toast.success(result.message);
      else if (result.message) toast.error(result.message);
      else if (fieldErrors.length) toast.error(fieldErrors[0][1][0]);
    });
  };

  // Client-side validation failed: toast the first problem (in form order);
  // every invalid field also gets a red border.
  const onInvalid = (formErrors) => {
    const first = ["name", "description", "email", "phone", "password"].find((f) => formErrors[f]);
    if (first) toast.error(formErrors[first].message);
  };

  return (
    <form onSubmit={handleSubmit(onValid, onInvalid)} noValidate className="space-y-3.5">
      <div className="space-y-3.5">
        <FormField id="logo" label="Logo" optional error={logoError}>
          {(fieldProps) => (
            <LogoDropzone
              id={fieldProps.id}
              value={logo}
              onSelect={selectLogo}
              onRemove={() => {
                setLogo(null);
                setLogoError(null);
              }}
              invalid={Boolean(logoError)}
              describedBy={fieldProps["aria-describedby"]}
            />
          )}
        </FormField>

        <FormField id="name" label="Organization name" error={errors.name?.message}>
          {(fieldProps) => (
            <Input {...fieldProps} {...register("name")} autoComplete="organization" placeholder="TechFest Committee, IIT Bombay" />
          )}
        </FormField>

        <FormField id="description" label="About your organization" optional error={errors.description?.message}>
          {(fieldProps) => (
            <div className="relative">
              <Textarea
                {...fieldProps}
                {...register("description")}
                rows={2}
                maxLength={DESCRIPTION_MAX}
                placeholder="What kind of events do you run?"
                className="min-h-[60px] pb-6"
              />
              <span className="pointer-events-none absolute right-3 bottom-2 text-xs text-muted-foreground tabular-nums">
                {description.length}/{DESCRIPTION_MAX}
              </span>
            </div>
          )}
        </FormField>
      </div>

      <div className="space-y-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField id="email" label="Work email" error={errors.email?.message}>
            {(fieldProps) => (
              <Input {...fieldProps} {...register("email")} type="email" autoComplete="email" placeholder="team@techfest.org" />
            )}
          </FormField>
          <FormField id="phone" label="Phone" error={errors.phone?.message}>
            {(fieldProps) => (
              <Input {...fieldProps} {...register("phone")} type="tel" autoComplete="tel" placeholder="+91 98765 43210" />
            )}
          </FormField>
        </div>

        <FormField id="password" label="Password" error={errors.password?.message}>
          {(fieldProps) => (
            <div className="space-y-2.5">
              <PasswordInput {...fieldProps} {...register("password")} autoComplete="new-password" />
              {/* live checklist: each rule lights up as it's met */}
              <ul className="flex flex-wrap gap-2" aria-label="Password requirements">
                {PASSWORD_RULES.map((rule) => {
                  const met = rule.test(password);
                  return (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                        met ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Check className={`size-3 ${met ? "opacity-100" : "opacity-30"}`} />
                      {rule.label}
                      <span className="sr-only">{met ? "(done)" : "(not yet)"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </FormField>
      </div>

      <div className="space-y-3 pt-1">
        <Button type="submit" size="lg" disabled={isPending} className="h-11 w-full rounded-full text-base">
          {isPending ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" />
              Creating your organization...
            </>
          ) : (
            <>
              Create organization <ArrowRight data-icon="inline-end" />
            </>
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </form>
  );
}
