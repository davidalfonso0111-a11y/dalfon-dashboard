import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Nieuw wachtwoord" };

export default async function SetPasswordPage() {
  await requireUser();
  return (
    <div className="max-w-sm">
      <PageHeader title="Nieuw wachtwoord">
        Minstens 12 tekens. Een zin van een paar woorden werkt goed.
      </PageHeader>
      <PasswordForm />
    </div>
  );
}
