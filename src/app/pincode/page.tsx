import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pinPending } from "@/lib/auth";
import { cancelLogin } from "@/lib/mfa-actions";
import { PinForm } from "./pin-form";

export const metadata: Metadata = { title: "Pincode" };

export default async function PinPage() {
  if (!(await pinPending())) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xs flex-col justify-center gap-5 px-4 text-center">
      <h1 className="font-display text-2xl font-bold">Geef je pincode in</h1>
      <PinForm />
      <form action={cancelLogin}>
        <button type="submit" className="text-sm text-muted hover:underline">
          Uitloggen
        </button>
      </form>
    </main>
  );
}
