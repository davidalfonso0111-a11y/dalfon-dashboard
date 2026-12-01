/** Gedeelde resultaattypes voor acties en data laden. */

export type ActionResult = { ok: true } | { ok: false; error: string };

export type LoadResult<T> = { ok: true; data: T } | { ok: false };
