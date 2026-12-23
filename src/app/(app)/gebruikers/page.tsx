import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listManagedUsers } from "@/lib/admin/users";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { CreateUserForm } from "@/components/users/create-user-form";
import { UserCard } from "@/components/users/user-card";

export const metadata: Metadata = { title: "Gebruikers" };

export default async function UsersPage() {
  await requireAdmin();
  const result = await listManagedUsers();

  return (
    <>
      <PageHeader eyebrow="Systeem" title="Gebruikers">
        Maak gebruikers aan en kies welke functies ze mogen gebruiken. Iedereen begint met lege gegevens en ziet nooit de
        gegevens van een ander. AI-postvak, Voorstellen, n8n, GitHub-koppeling en dit scherm blijven altijd alleen voor jou.
      </PageHeader>

      <CreateUserForm />

      <section aria-labelledby="gebruikers-lijst" className="mt-8">
        <h2 id="gebruikers-lijst" className="mb-3 text-sm font-medium text-muted">
          Gebruikers {result.ok ? <span className="text-faint">{result.data.length}</span> : null}
        </h2>
        {!result.ok ? (
          <LoadError what="De gebruikers" />
        ) : result.data.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
            Nog geen gebruikers. Maak er hierboven een aan.
          </p>
        ) : (
          <ul className="space-y-3">
            {result.data.map((u) => (
              <UserCard key={u.id} user={u} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
