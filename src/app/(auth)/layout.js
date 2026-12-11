import Image from "next/image";
import { Logo } from "@/components/landing/site-header";

// Shared frame for /login and /signup: form on the left, photo on the right (desktop only).
export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-5 sm:px-10">
        <Logo />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-5">{children}</main>
      </div>

      <div className="relative hidden overflow-hidden bg-[#d8c4b0] lg:sticky lg:top-0 lg:block lg:h-svh">
        <Image
          src="/hero.jpg"
          alt=""
          fill
          priority
          sizes="50vw"
          className="object-cover object-[62%_center]"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#221c1b]/70 to-transparent p-10 pt-32">
          <p className="max-w-md font-display text-4xl leading-tight text-white">
            Your whole event, <em>one link</em> away.
          </p>
          <p className="mt-3 max-w-sm text-sm text-white/80">
            Event pages, custom registration forms, seat limits and confirmation emails.
          </p>
        </div>
      </div>
    </div>
  );
}
