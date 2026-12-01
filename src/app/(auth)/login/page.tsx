import type { Metadata } from "next";
import Link from "next/link";
import { FormMessage } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Inloggen" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const { link } = await searchParams;

  return (
    <div>
      <h1 className="mb-6 text-[26px] font-semibold leading-tight [font-stretch:92%]">
        Inloggen
      </h1>
      {link === "ongeldig" ? (
        <div className="mb-5">
          <FormMessage tone="error">
            Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.
          </FormMessage>
        </div>
      ) : null}
      <LoginForm />
      <p className="mt-6 text-sm text-muted">
        <Link
          href="/wachtwoord-vergeten"
          className="underline decoration-line-strong underline-offset-4 hover:text-text"
        >
          Wachtwoord vergeten?
        </Link>
      </p>
    </div>
  );
}
