import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { mfaPending } from "@/lib/auth";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Tweede stap" };

export default async function MfaPage() {
  if (!(await mfaPending())) redirect("/");
  return (
    <div>
      <h1 className="mb-2 text-[26px] font-semibold leading-tight [font-stretch:92%]">Tweede stap</h1>
      <p className="mb-6 text-sm text-muted">Vul de code uit je verificatie-app in.</p>
      <CodeForm />
    </div>
  );
}
