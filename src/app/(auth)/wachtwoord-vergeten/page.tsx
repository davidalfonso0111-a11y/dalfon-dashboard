import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Wachtwoord vergeten" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="mb-2 text-[26px] font-semibold leading-tight [font-stretch:92%]">
        Wachtwoord vergeten
      </h1>
      <p className="mb-6 text-muted">
        Je krijgt een link om een nieuw wachtwoord in te stellen.
      </p>
      <ResetForm />
      <p className="mt-6 text-sm text-muted">
        <Link
          href="/login"
          className="underline decoration-line-strong underline-offset-4 hover:text-text"
        >
          Terug naar inloggen
        </Link>
      </p>
    </div>
  );
}
