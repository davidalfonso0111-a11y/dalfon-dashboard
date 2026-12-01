import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";
import { allowedUserId, serviceRoleKey, supabaseConfig } from "@/lib/env";
import { parseFeatures, type Feature } from "@/lib/auth-rules";
import type { ActionResult, LoadResult } from "@/lib/result";
import { MAX_MANAGED_USERS, createUserSchema, passwordSchema, userIdSchema, type ManagedUser } from "./logic";

/**
 * Gebruikersbeheer. Dit is het ENIGE bestand in de app dat de service-role-sleutel voor de gebruikersadministratie
 * gebruikt (naast het alleen-lezen botbestand). Elke functie controleert zelf eerst dat de aanvrager de
 * superadmin is, en werkt uitsluitend op "beheerde" gebruikers: accounts met een rij in user_access.
 * De superadmin zelf (en andere accounts, zoals die van je andere projecten) kunnen hier nooit worden
 * gewijzigd of verwijderd.
 */

const BUCKETS = ["trade-images", "idea-images", "certificate-images"] as const;

function adminClient() {
  const key = serviceRoleKey();
  if (!key) return null;
  const { url } = supabaseConfig();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const NOT_CONFIGURED = "De geheime Supabase-sleutel ontbreekt in Vercel (zie README, hoofdstuk Bot).";
const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

async function managedIds(client: NonNullable<ReturnType<typeof adminClient>>): Promise<Set<string> | null> {
  const { data, error } = await client.from("user_access").select("user_id").limit(1000);
  if (error) return null;
  return new Set((data ?? []).map((r) => String(r.user_id)));
}

/** Controleert dat het doelwit een beheerde gebruiker is en niet de superadmin. */
async function guardTarget(client: NonNullable<ReturnType<typeof adminClient>>, rawId: string) {
  const parsed = userIdSchema.safeParse(rawId);
  if (!parsed.success) return null;
  const id = parsed.data.toLowerCase();
  if (id === allowedUserId()?.toLowerCase()) return null;
  const ids = await managedIds(client);
  return ids && ids.has(id) ? id : null;
}

export async function listManagedUsers(): Promise<LoadResult<ManagedUser[]>> {
  await requireAdmin();
  const client = adminClient();
  if (!client) return { ok: false };

  const [users, access] = await Promise.all([
    client.auth.admin.listUsers({ page: 1, perPage: 200 }),
    client.from("user_access").select("user_id, features").limit(1000),
  ]);
  if (users.error || access.error) return { ok: false };

  const byId = new Map((access.data ?? []).map((r) => [String(r.user_id), parseFeatures(r.features)]));
  const list: ManagedUser[] = [];
  for (const u of users.data.users) {
    const features = byId.get(u.id);
    if (!features) continue; // geen beheerde gebruiker
    list.push({
      id: u.id,
      email: u.email ?? "(geen e-mail)",
      createdAt: u.created_at ?? null,
      lastSignInAt: u.last_sign_in_at ?? null,
      features,
    });
  }
  list.sort((a, b) => a.email.localeCompare(b.email));
  return { ok: true, data: list };
}

export async function createManagedUser(rawEmail: string, rawPassword: string, features: Feature[]): Promise<ActionResult> {
  await requireAdmin();
  const client = adminClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };

  const parsed = createUserSchema.safeParse({ email: rawEmail.trim(), password: rawPassword });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ongeldige invoer" };

  const existing = await managedIds(client);
  if (!existing) return { ok: false, error: FAILED };
  if (existing.size >= MAX_MANAGED_USERS) {
    return { ok: false, error: `Maximaal ${MAX_MANAGED_USERS} gebruikers.` };
  }

  const created = await client.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (created.error || !created.data.user) {
    const taken = /already|registered|exists/i.test(created.error?.message ?? "");
    return { ok: false, error: taken ? "Dit e-mailadres heeft al een account." : FAILED };
  }

  const id = created.data.user.id;
  const inserted = await client.from("user_access").insert({ user_id: id, features: parseFeatures(features) });
  if (inserted.error) {
    // Geen account zonder toegangsrij laten rondslingeren.
    await client.auth.admin.deleteUser(id);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}

export async function setManagedFeatures(rawId: string, features: Feature[]): Promise<ActionResult> {
  await requireAdmin();
  const client = adminClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };
  const target = await guardTarget(client, rawId);
  if (!target) return { ok: false, error: "Onbekende gebruiker." };

  const { error } = await client.from("user_access").update({ features: parseFeatures(features) }).eq("user_id", target);
  return error ? { ok: false, error: FAILED } : { ok: true };
}

export async function resetManagedPassword(rawId: string, rawPassword: string): Promise<ActionResult> {
  await requireAdmin();
  const client = adminClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };
  const target = await guardTarget(client, rawId);
  if (!target) return { ok: false, error: "Onbekende gebruiker." };

  const password = passwordSchema.safeParse(rawPassword);
  if (!password.success) return { ok: false, error: password.error.issues[0]?.message ?? "Ongeldig wachtwoord" };

  const { error } = await client.auth.admin.updateUserById(target, { password: password.data });
  return error ? { ok: false, error: FAILED } : { ok: true };
}

/** Verwijdert het account, al zijn gegevens (via de database) en zijn bestanden. Kan niet ongedaan worden gemaakt. */
export async function deleteManagedUser(rawId: string): Promise<ActionResult> {
  await requireAdmin();
  const client = adminClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED };
  const target = await guardTarget(client, rawId);
  if (!target) return { ok: false, error: "Onbekende gebruiker." };

  for (const bucket of BUCKETS) {
    for (let round = 0; round < 20; round++) {
      const listed = await client.storage.from(bucket).list(target, { limit: 1000 });
      if (listed.error) return { ok: false, error: FAILED };
      const files = (listed.data ?? []).filter((f) => f.name && f.id).map((f) => `${target}/${f.name}`);
      if (files.length === 0) break;
      const removed = await client.storage.from(bucket).remove(files);
      if (removed.error) return { ok: false, error: FAILED };
    }
  }

  // Alle tabellen verwijzen met "on delete cascade" naar het account, dus de gegevens verdwijnen mee.
  const { error } = await client.auth.admin.deleteUser(target);
  return error ? { ok: false, error: FAILED } : { ok: true };
}
