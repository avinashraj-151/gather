"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LogOut, Mail, Phone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { logout } from "@/lib/actions/auth";
import { updateOrganizationProfile, updatePassword } from "@/lib/actions/settings";
import { LOGO_TYPES, validateLogo } from "@/lib/validations/auth";

function getInitials(name) {
  const parts = String(name || "Org")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "OR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function OrgLogoMark({ logoUrl, name, size = "lg" }) {
  const dims =
    size === "lg"
      ? "size-[72px] rounded-2xl text-2xl"
      : "size-12 rounded-xl text-base";

  if (logoUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-foreground/[0.08] bg-card shadow-2xs ${dims}`}
      >
        <Image
          src={logoUrl}
          alt={name || "Organization logo"}
          fill
          unoptimized
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-primary font-heading font-bold tracking-tight text-primary-foreground shadow-2xs ${dims}`}
    >
      {getInitials(name)}
    </div>
  );
}

export function SettingsStudio({ initialOrg, loginEmail, memberSince }) {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("profile");

  // Saved baseline (updates cleanly after every successful save)
  const [savedOrg, setSavedOrg] = useState({
    name: initialOrg.name ?? "",
    email: initialOrg.email ?? "",
    phone: initialOrg.phone ?? "",
    description: initialOrg.description ?? "",
    logo_url: initialOrg.logo_url ?? null,
  });

  // Editable form state
  const [name, setName] = useState(savedOrg.name);
  const [email, setEmail] = useState(savedOrg.email);
  const [phone, setPhone] = useState(savedOrg.phone);
  const [description, setDescription] = useState(savedOrg.description);
  const [pendingLogo, setPendingLogo] = useState(null); // { file, url } | null
  const [removeLogo, setRemoveLogo] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSavingProfile, startSaveProfile] = useTransition();

  // Password form state (Account tab)
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwErrors, setPwErrors] = useState({});
  const [isUpdatingPw, startUpdatePw] = useTransition();
  const [isSigningOut, startSignOut] = useTransition();

  // Cleanup local preview blob URL
  useEffect(() => {
    return () => {
      if (pendingLogo?.url) URL.revokeObjectURL(pendingLogo.url);
    };
  }, [pendingLogo]);

  const previewLogoUrl = pendingLogo?.url ?? (removeLogo ? null : savedOrg.logo_url);
  const hasLogo = Boolean(previewLogoUrl);

  const isDirty =
    name !== savedOrg.name ||
    email !== savedOrg.email ||
    phone !== savedOrg.phone ||
    description !== savedOrg.description ||
    Boolean(pendingLogo) ||
    (removeLogo && Boolean(savedOrg.logo_url));

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleLogoFile = (e) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;

    const err = validateLogo(file);
    if (err) {
      toast.error(err);
      return;
    }

    if (pendingLogo?.url) URL.revokeObjectURL(pendingLogo.url);
    setPendingLogo({ file, url: URL.createObjectURL(file) });
    setRemoveLogo(false);
    clearFieldError("logo");
  };

  const handleRemoveLogo = () => {
    if (pendingLogo?.url) URL.revokeObjectURL(pendingLogo.url);
    setPendingLogo(null);
    setRemoveLogo(true);
    clearFieldError("logo");
  };

  const handleCancel = () => {
    if (pendingLogo?.url) URL.revokeObjectURL(pendingLogo.url);
    setName(savedOrg.name);
    setEmail(savedOrg.email);
    setPhone(savedOrg.phone);
    setDescription(savedOrg.description);
    setPendingLogo(null);
    setRemoveLogo(false);
    setFieldErrors({});
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!isDirty || isSavingProfile) return;

    setFieldErrors({});
    const formData = new FormData();
    formData.append("name", name);
    formData.append("email", email);
    formData.append("phone", phone);
    formData.append("description", description);
    formData.append("removeLogo", String(removeLogo));
    if (pendingLogo?.file) {
      formData.append("logo", pendingLogo.file);
    }

    startSaveProfile(async () => {
      const res = await updateOrganizationProfile(formData);
      if (res?.fieldErrors) setFieldErrors(res.fieldErrors);
      if (res?.error) {
        toast.error(res.error);
        return;
      }

      if (res?.org) {
        const nextSaved = {
          name: res.org.name ?? "",
          email: res.org.email ?? "",
          phone: res.org.phone ?? "",
          description: res.org.description ?? "",
          logo_url: res.org.logo_url ?? null,
        };
        if (pendingLogo?.url) URL.revokeObjectURL(pendingLogo.url);
        setSavedOrg(nextSaved);
        setName(nextSaved.name);
        setEmail(nextSaved.email);
        setPhone(nextSaved.phone);
        setDescription(nextSaved.description);
        setPendingLogo(null);
        setRemoveLogo(false);
        toast.success("Organization profile saved");
        router.refresh();
      }
    });
  };

  const handleUpdatePassword = (e) => {
    e.preventDefault();
    if (isUpdatingPw) return;
    setPwErrors({});

    startUpdatePw(async () => {
      const res = await updatePassword({ password: newPassword, confirmPassword });
      if (res?.fieldErrors) setPwErrors(res.fieldErrors);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    });
  };

  const handleSignOut = () => {
    startSignOut(async () => {
      await logout();
    });
  };

  return (
    <div className="max-w-5xl">
      {/* Page Header */}
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Settings
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
          Manage your organization&apos;s identity and contact details.
        </p>
      </div>

      {/* Underline Tab Bar */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="mt-6 flex items-center gap-7 border-b border-border/80"
      >
        {[
          { key: "profile", label: "Organization profile" },
          { key: "account", label: "Account" },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`relative cursor-pointer pb-3 text-sm font-semibold transition-colors ${
                active
                  ? "text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Organization profile */}
      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          noValidate
          className="mt-6 overflow-hidden rounded-2xl border border-foreground/[0.08] bg-card shadow-[0_1px_3px_rgba(34,28,27,0.04)]"
        >
          <div className="grid lg:grid-cols-[minmax(0,1.38fr)_1px_minmax(300px,0.92fr)]">
            {/* Left column: Identity form */}
            <div className="p-6 sm:p-8">
              <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
                Organization identity
              </h2>

              {/* Logo uploader row */}
              <div className="mt-5 flex flex-wrap items-center gap-4 sm:gap-5">
                <OrgLogoMark logoUrl={previewLogoUrl} name={name || savedOrg.name} size="lg" />

                <div className="min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={LOGO_TYPES.join(",")}
                    onChange={handleLogoFile}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-9 rounded-xl border-foreground/15 bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted/60"
                    >
                      {hasLogo ? "Change logo" : "Upload logo"}
                    </Button>
                    {hasLogo && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="cursor-pointer text-xs font-medium text-primary transition-opacity hover:opacity-80"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Square image · PNG, JPG or WebP · Up to 2 MB
                  </p>
                  {fieldErrors.logo?.[0] && (
                    <p className="mt-1 text-xs font-medium text-destructive">
                      {fieldErrors.logo[0]}
                    </p>
                  )}
                </div>
              </div>

              {/* Fields */}
              <div className="mt-6 space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="org-name" className="text-xs font-semibold text-foreground">
                    Organization name <span className="text-primary">*</span>
                  </Label>
                  <Input
                    id="org-name"
                    value={name}
                    maxLength={120}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearFieldError("name");
                    }}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="e.g. TechFest Demo Committee"
                    className="h-10 rounded-xl bg-card"
                  />
                  {fieldErrors.name?.[0] && (
                    <p className="text-xs font-medium text-destructive">{fieldErrors.name[0]}</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="org-email" className="text-xs font-semibold text-foreground">
                      Contact email <span className="text-primary">*</span>
                    </Label>
                    <Input
                      id="org-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      aria-invalid={Boolean(fieldErrors.email)}
                      placeholder="hello@example.com"
                      className="h-10 rounded-xl bg-card"
                    />
                    {fieldErrors.email?.[0] && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.email[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="org-phone" className="text-xs font-semibold text-foreground">
                      Phone number
                    </Label>
                    <Input
                      id="org-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError("phone");
                      }}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      placeholder="+91 98765 43210"
                      className="h-10 rounded-xl bg-card"
                    />
                    {fieldErrors.phone?.[0] && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.phone[0]}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="org-about" className="text-xs font-semibold text-foreground">
                      About your organization
                    </Label>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {description.length}/500
                    </span>
                  </div>
                  <Textarea
                    id="org-about"
                    rows={3}
                    maxLength={500}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      clearFieldError("description");
                    }}
                    aria-invalid={Boolean(fieldErrors.description)}
                    placeholder="Tell attendees what your organization builds, hosts, and stands for."
                    className="min-h-[88px] rounded-xl bg-card text-sm leading-relaxed"
                  />
                  {fieldErrors.description?.[0] ? (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.description[0]}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      This description helps attendees get to know your team.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Vertical divider */}
            <span aria-hidden="true" className="my-6 hidden bg-border/80 lg:block" />

            {/* Right column: Live Public Organizer Profile Preview */}
            <aside className="border-t border-border/80 p-6 sm:p-8 lg:border-t-0">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Public organizer profile
              </p>

              <div className="mt-4 flex items-center gap-3.5">
                <OrgLogoMark logoUrl={previewLogoUrl} name={name || savedOrg.name} size="md" />
                <p className="min-w-0 truncate font-heading text-base font-bold tracking-tight text-foreground">
                  {name.trim() || "Your organization"}
                </p>
              </div>

              <p className="mt-3.5 text-sm leading-relaxed text-muted-foreground">
                {description.trim() ||
                  "Add a short description to introduce your organization to attendees."}
              </p>

              <div className="mt-4 space-y-2 text-sm text-foreground/85">
                <p className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{email.trim() || "No contact email set"}</span>
                </p>
                {phone.trim() && (
                  <p className="flex items-center gap-2.5">
                    <Phone className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{phone.trim()}</span>
                  </p>
                )}
              </div>

              <div className="my-6 h-px bg-border/80" />

              <h3 className="font-heading text-base font-bold tracking-tight text-foreground">
                Where this appears
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Your organization details can be shown on the event pages you publish.
              </p>
            </aside>
          </div>

          {/* Integrated Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/80 bg-background/40 px-6 py-4 sm:px-8">
            <span
              className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
              aria-live="polite"
            >
              {isDirty ? (
                <>
                  <span className="size-1.5 rounded-full bg-primary" />
                  Unsaved changes
                </>
              ) : (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  All changes saved
                </>
              )}
            </span>

            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={!isDirty || isSavingProfile}
                onClick={handleCancel}
                className="h-9 rounded-xl border-foreground/15 bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/60 disabled:opacity-45"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!isDirty || isSavingProfile}
                className="h-9 rounded-xl px-5 text-sm font-medium shadow-xs disabled:opacity-50"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="animate-spin" data-icon="inline-start" /> Saving…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: Account */}
      {activeTab === "account" && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-foreground/[0.08] bg-card shadow-[0_1px_3px_rgba(34,28,27,0.04)]">
          <div className="grid lg:grid-cols-[minmax(0,1.38fr)_1px_minmax(300px,0.92fr)]">
            {/* Left: Sign-in email + password update */}
            <form onSubmit={handleUpdatePassword} noValidate className="p-6 sm:p-8">
              <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
                Login &amp; security
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage the credentials used to access your organization dashboard.
              </p>

              <div className="mt-5 space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="acct-email" className="text-xs font-semibold text-foreground">
                    Sign-in email
                  </Label>
                  <Input
                    id="acct-email"
                    value={loginEmail}
                    readOnly
                    disabled
                    className="h-10 rounded-xl bg-muted/50 text-muted-foreground"
                  />
                </div>

                <div className="border-t border-border/80 pt-5">
                  <h3 className="font-heading text-sm font-bold tracking-tight text-foreground">
                    Change password
                  </h3>
                  <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-password" className="text-xs font-semibold text-foreground">
                        New password
                      </Label>
                      <PasswordInput
                        id="new-password"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          setPwErrors((prev) => ({ ...prev, password: undefined }));
                        }}
                        aria-invalid={Boolean(pwErrors.password)}
                        placeholder="At least 8 characters"
                      />
                      {pwErrors.password?.[0] && (
                        <p className="text-xs font-medium text-destructive">
                          {pwErrors.password[0]}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="confirm-password"
                        className="text-xs font-semibold text-foreground"
                      >
                        Confirm password
                      </Label>
                      <PasswordInput
                        id="confirm-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setPwErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                        }}
                        aria-invalid={Boolean(pwErrors.confirmPassword)}
                        placeholder="Re-enter new password"
                      />
                      {pwErrors.confirmPassword?.[0] && (
                        <p className="text-xs font-medium text-destructive">
                          {pwErrors.confirmPassword[0]}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Use at least 8 characters with both letters and numbers.
                  </p>
                  <div className="mt-4">
                    <Button
                      type="submit"
                      disabled={isUpdatingPw || !newPassword || !confirmPassword}
                      className="h-9 rounded-xl px-5 text-sm font-medium shadow-xs"
                    >
                      {isUpdatingPw ? (
                        <>
                          <Loader2 className="animate-spin" data-icon="inline-start" /> Updating…
                        </>
                      ) : (
                        "Update password"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </form>

            {/* Vertical divider */}
            <span aria-hidden="true" className="my-6 hidden bg-border/80 lg:block" />

            {/* Right: Account status + session */}
            <aside className="border-t border-border/80 p-6 sm:p-8 lg:border-t-0">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Account status
              </p>

              <div className="mt-4 flex items-center gap-2.5">
                {initialOrg.is_active ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                    <ShieldCheck className="size-3.5" /> Active organization
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive ring-1 ring-destructive/15">
                    Deactivated
                  </span>
                )}
              </div>

              {memberSince && (
                <p className="mt-3 text-xs text-muted-foreground">Member since {memberSince}</p>
              )}

              <div className="my-6 h-px bg-border/80" />

              <h3 className="font-heading text-base font-bold tracking-tight text-foreground">
                Session
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Sign out of Gather on this browser. You can sign back in anytime.
              </p>

              <Button
                type="button"
                variant="outline"
                disabled={isSigningOut}
                onClick={handleSignOut}
                className="mt-4 h-9 rounded-xl border-foreground/15 bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted/60"
              >
                {isSigningOut ? (
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                ) : (
                  <LogOut className="size-3.5" data-icon="inline-start" />
                )}
                Sign out
              </Button>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
