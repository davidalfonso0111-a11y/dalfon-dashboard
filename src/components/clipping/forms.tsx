"use client";

import { useState, useTransition } from "react";
import {
  addClippingPayout,
  createCampaign,
  createClip,
  deleteCampaign,
  deleteClip,
  updateCampaign,
  updateClip,
} from "@/app/(app)/clipping/actions";
import { IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/projects/forms";
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_STATUS_LABEL,
  PLATFORMS,
  PLATFORM_COLOR,
  PLATFORM_LABEL,
  type Campaign,
  type Clip,
} from "@/lib/clipping/logic";
import { formatDayMonth } from "@/lib/dates";
import type { ActionResult } from "@/lib/result";

const primary =
  "h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60";
const ghost = "h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text";
const num = new Intl.NumberFormat("nl-BE");

function centsField(cents: number | null) {
  return cents === null ? "" : (cents / 100).toFixed(2).replace(".", ",").replace(/,00$/, "");
}

function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<ActionResult>, onOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const r = await action();
      if (r.ok) onOk?.();
      else setError(r.error);
    });
  }
  return { error, pending, run };
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-bad-text">
      {error}
    </p>
  ) : null;
}

/* ---------------- Campagnes ---------------- */

function CampaignFields({ p, c }: { p: string; c?: Campaign }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field id={`${p}-name`} label="Naam">
        <input id={`${p}-name`} name="name" required maxLength={80} defaultValue={c?.name} placeholder="bv. Whop – podcast X" className={fieldClass} />
      </Field>
      <Field id={`${p}-status`} label="Status">
        <select id={`${p}-status`} name="status" defaultValue={c?.status ?? "active"} className={fieldClass}>
          {CAMPAIGN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {CAMPAIGN_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${p}-rate`} label="Vergoeding per 1.000 views (€)">
        <input id={`${p}-rate`} name="rate" inputMode="decimal" defaultValue={centsField(c?.rate_cents ?? null)} placeholder="bv. 1,50" className={fieldClass} />
      </Field>
      <Field id={`${p}-budget`} label="Budget van de campagne (€)">
        <input id={`${p}-budget`} name="budget" inputMode="decimal" defaultValue={centsField(c?.budget_cents ?? null)} placeholder="optioneel" className={fieldClass} />
      </Field>
      <Field id={`${p}-url`} label="Link (optioneel)">
        <input id={`${p}-url`} name="url" type="url" defaultValue={c?.url ?? ""} placeholder="https://…" className={fieldClass} />
      </Field>
      <Field id={`${p}-note`} label="Notitie (optioneel)">
        <input id={`${p}-note`} name="note" maxLength={1000} defaultValue={c?.note ?? ""} placeholder="bv. alleen NL-clips" className={fieldClass} />
      </Field>
    </div>
  );
}

export function AddCampaignForm() {
  const { error, pending, run } = useAction();
  const [key, setKey] = useState(0);
  return (
    <details className="rounded-xl border border-line bg-panel">
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        + Campagne toevoegen
      </summary>
      <form key={key} action={(fd) => run(() => createCampaign(fd), () => setKey((k) => k + 1))} className="space-y-3 border-t border-line p-4">
        <CampaignFields p="new-campaign" />
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Bezig…" : "Toevoegen"}
        </button>
        <ErrorText error={error} />
      </form>
    </details>
  );
}

export function CampaignActions({ campaign }: { campaign: Campaign }) {
  const { error, pending, run } = useAction();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  if (mode === "edit") {
    return (
      <form
        action={(fd) => {
          fd.set("id", campaign.id);
          run(() => updateCampaign(fd), () => setMode("view"));
        }}
        className="mt-3 space-y-3 border-t border-line pt-3"
      >
        <CampaignFields p={`campaign-${campaign.id}`} c={campaign} />
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Bezig…" : "Opslaan"}
          </button>
          <button type="button" onClick={() => setMode("view")} className={ghost}>
            Annuleren
          </button>
        </div>
        <ErrorText error={error} />
      </form>
    );
  }
  return (
    <div className="flex items-center gap-1">
      {mode === "confirm" ? (
        <>
          <span className="text-[13px] text-muted">Verwijderen? Clips blijven bestaan.</span>
          <button type="button" disabled={pending} onClick={() => run(() => deleteCampaign(campaign.id))} className="h-8 rounded-md border border-bad/50 px-3 text-[13px] text-bad hover:bg-bad/10">
            Ja
          </button>
          <button type="button" onClick={() => setMode("view")} className="h-8 rounded-md px-3 text-[13px] text-muted hover:bg-raised">
            Nee
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => setMode("edit")} aria-label={`Bewerk campagne ${campaign.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text">
            <IconPencil width={16} height={16} />
          </button>
          <button type="button" onClick={() => setMode("confirm")} aria-label={`Verwijder campagne ${campaign.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad">
            <IconTrash width={16} height={16} />
          </button>
        </>
      )}
      <ErrorText error={error} />
    </div>
  );
}

/* ---------------- Clips ---------------- */

function ClipFields({ p, c, campaigns, today }: { p: string; c?: Clip; campaigns: Campaign[]; today: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="sm:col-span-2">
        <Field id={`${p}-title`} label="Titel">
          <input id={`${p}-title`} name="title" required maxLength={120} defaultValue={c?.title} placeholder="bv. Hormozi over pricing" className={fieldClass} />
        </Field>
      </div>
      <Field id={`${p}-platform`} label="Platform">
        <select id={`${p}-platform`} name="platform" defaultValue={c?.platform ?? "tiktok"} className={fieldClass}>
          {PLATFORMS.map((x) => (
            <option key={x} value={x}>
              {PLATFORM_LABEL[x]}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${p}-posted`} label="Gepost op">
        <input id={`${p}-posted`} name="postedOn" type="date" required defaultValue={c?.posted_on ?? today} className={fieldClass} />
      </Field>
      <div className="sm:col-span-2">
        <Field id={`${p}-campaign`} label="Campagne">
          <select id={`${p}-campaign`} name="campaignId" defaultValue={c?.campaign_id ?? ""} className={fieldClass}>
            <option value="">Geen campagne (eigen account)</option>
            {campaigns.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id={`${p}-url`} label="Link naar de clip (optioneel)">
          <input id={`${p}-url`} name="url" type="url" defaultValue={c?.url ?? ""} placeholder="https://www.tiktok.com/@…" className={fieldClass} />
        </Field>
      </div>
      <Field id={`${p}-views`} label="Views">
        <input id={`${p}-views`} name="views" inputMode="numeric" defaultValue={c ? String(c.views) : ""} placeholder="bv. 15,3k" className={fieldClass} />
      </Field>
      <Field id={`${p}-likes`} label="Likes">
        <input id={`${p}-likes`} name="likes" inputMode="numeric" defaultValue={c ? String(c.likes) : ""} placeholder="0" className={fieldClass} />
      </Field>
      <Field id={`${p}-comments`} label="Reacties">
        <input id={`${p}-comments`} name="comments" inputMode="numeric" defaultValue={c ? String(c.comments) : ""} placeholder="0" className={fieldClass} />
      </Field>
      <Field id={`${p}-shares`} label="Shares">
        <input id={`${p}-shares`} name="shares" inputMode="numeric" defaultValue={c ? String(c.shares) : ""} placeholder="0" className={fieldClass} />
      </Field>
    </div>
  );
}

export function AddClipForm({ campaigns, today }: { campaigns: Campaign[]; today: string }) {
  const { error, pending, run } = useAction();
  const [key, setKey] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
    <details className="rounded-xl border border-line bg-panel" open>
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        + Clip toevoegen
      </summary>
      <form
        key={key}
        action={(fd) => {
          setSaved(false);
          run(() => createClip(fd), () => {
            setKey((k) => k + 1);
            setSaved(true);
          });
        }}
        className="space-y-3 border-t border-line p-4"
      >
        <ClipFields p="new-clip" campaigns={campaigns} today={today} />
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Bezig…" : "Clip toevoegen"}
          </button>
          {saved ? (
            <span role="status" className="text-sm text-ok">
              Toegevoegd.
            </span>
          ) : null}
        </div>
        <ErrorText error={error} />
      </form>
    </details>
  );
}

export function ClipRow({ clip, campaigns, today, campaignName }: { clip: Clip; campaigns: Campaign[]; today: string; campaignName: string | null }) {
  const { error, pending, run } = useAction();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");

  if (mode === "edit") {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form
          action={(fd) => {
            fd.set("id", clip.id);
            run(() => updateClip(fd), () => setMode("view"));
          }}
          className="space-y-3"
        >
          <ClipFields p={`clip-${clip.id}`} c={clip} campaigns={campaigns} today={today} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button type="button" onClick={() => setMode("view")} className={ghost}>
              Annuleren
            </button>
          </div>
          <ErrorText error={error} />
        </form>
      </li>
    );
  }

  const interactions = clip.likes + clip.comments + clip.shares;
  return (
    <li className={cx("py-2.5", pending && "opacity-60")}>
      <div className="flex items-center gap-3">
        <span className={cx("h-8 w-1.5 shrink-0 rounded-full", PLATFORM_COLOR[clip.platform].bg)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">
            {clip.url ? (
              <a href={clip.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {clip.title}
              </a>
            ) : (
              clip.title
            )}
          </p>
          <p className="truncate text-xs text-faint">
            {PLATFORM_LABEL[clip.platform]} · {formatDayMonth(clip.posted_on)}
            {campaignName ? ` · ${campaignName}` : ""}
            {interactions ? ` · ${num.format(interactions)} interacties` : ""}
          </p>
        </div>
        <p className="shrink-0 text-right font-display text-[15px] font-bold tabular-nums">
          {num.format(clip.views)}
          <span className="ml-1 text-xs font-normal text-faint">views</span>
        </p>
        {mode === "confirm" ? (
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" disabled={pending} onClick={() => run(() => deleteClip(clip.id))} className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10">
              Verwijder
            </button>
            <button type="button" onClick={() => setMode("view")} className="h-8 rounded-md px-2 text-[13px] text-muted hover:bg-raised">
              Nee
            </button>
          </span>
        ) : (
          <span className="flex shrink-0 items-center">
            <button type="button" onClick={() => setMode("edit")} aria-label={`Bewerk clip ${clip.title}`} title="Views bijwerken of bewerken" className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text">
              <IconPencil width={16} height={16} />
            </button>
            <button type="button" onClick={() => setMode("confirm")} aria-label={`Verwijder clip ${clip.title}`} className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad">
              <IconTrash width={16} height={16} />
            </button>
          </span>
        )}
      </div>
      <ErrorText error={error} />
    </li>
  );
}

/* ---------------- Uitbetaling ---------------- */

export function PayoutForm({ today }: { today: string }) {
  const { error, pending, run } = useAction();
  const [key, setKey] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
    <form
      key={key}
      action={(fd) => {
        setSaved(false);
        run(() => addClippingPayout(fd), () => {
          setKey((k) => k + 1);
          setSaved(true);
        });
      }}
      className="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-[150px_130px_1fr]">
        <Field id="payout-date" label="Datum">
          <input id="payout-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
        </Field>
        <Field id="payout-amount" label="Bedrag (€)">
          <input id="payout-amount" name="amount" inputMode="decimal" required placeholder="bv. 125,40" className={fieldClass} />
        </Field>
        <Field id="payout-desc" label="Omschrijving">
          <input id="payout-desc" name="description" required maxLength={120} placeholder="bv. Whop uitbetaling week 48" className={fieldClass} />
        </Field>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Bezig…" : "Uitbetaling boeken"}
        </button>
        {saved ? (
          <span role="status" className="text-sm text-ok">
            Geboekt, ook in Boekhouding en Financiën.
          </span>
        ) : null}
      </div>
      <ErrorText error={error} />
    </form>
  );
}
