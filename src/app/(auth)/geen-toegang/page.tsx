import type { Metadata } from "next";
import { signOut } from "@/app/(app)/actions";

export const metadata: Metadata = { title: "Geen toegang" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold">Geen toegang</h1>
      <p className="mb-6 text-[15px] text-muted">
        Dit account heeft geen toegang (meer) tot Dalfon Dashboard. Vraag de beheerder om het opnieuw in te stellen.
      </p>
      <form action={signOut}>
        <button
          type="submit"
          className="h-11 w-full rounded-lg bg-accent px-4 font-semibold text-accent-ink hover:bg-accent-hover"
        >
          Uitloggen
        </button>
      </form>
    </>
  );
}
