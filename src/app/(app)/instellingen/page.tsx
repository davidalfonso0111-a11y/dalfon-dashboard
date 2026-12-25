import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { readAppearance } from "@/lib/appearance-server";
import {
  ACCENTS,
  BACKGROUNDS,
  TEXT_TONES,
  THEMES,
  THEME_LABEL,
  backgroundPalette,
  contrastRatio,
  textPalette,
} from "@/lib/appearance";
import { PushPanel } from "@/components/push/push-panel";
import { PinPanel } from "@/components/pin-panel";
import { pinEnabled } from "@/lib/pin/status";
import { MfaPanel } from "@/components/mfa-panel";
import { pushKeys } from "@/lib/env";
import { PageHeader, cx } from "@/components/ui";
import { IconArrowDown, IconArrowUp } from "@/components/icons";
import { loadTodaySettings } from "@/lib/today-layout/data";
import { IMPACT_IDS, IMPACT_LABEL, SECTION_LABEL, visibleSections } from "@/lib/today-layout/logic";
import {
  moveTodaySection,
  resetColors,
  setAccent,
  setBackground,
  setCustomAccent,
  setTextTone,
  setTheme,
  toggleNewsImpact,
} from "./actions";

export const metadata: Metadata = { title: "Instellingen" };

export default async function SettingsPage() {
  const user = await requireUser();
  const appearance = await readAppearance();
  const { theme, accent, customAccent, background, textTone } = appearance;
  const push = pushKeys();
  const surface = backgroundPalette(background, theme);
  const lowContrastAccent =
    accent === "custom" && customAccent ? contrastRatio(customAccent, surface.ink) < 3 : false;
  const { order: fullOrder, impacts } = await loadTodaySettings();
  const order = visibleSections(fullOrder, user);

  return (
    <>
      <PageHeader eyebrow="Systeem" title="Instellingen">
        Indeling van Vandaag, thema en kleuren. Thema en kleuren gelden voor dit toestel, de indeling voor je hele account.
      </PageHeader>

      {user.isAdmin ? (
        <section aria-labelledby="backup-titel" className="mb-10">
          <h2 id="backup-titel" className="mb-1 text-lg font-semibold">
            Back-up
          </h2>
          <p className="mb-3 text-sm text-muted">
            Download al je gegevens in één bestand. Foto&apos;s zelf zitten er niet in. Bewaar het op een veilige plek: je mails en
            cijfers staan erin.
          </p>
          <a href="/api/backup" download className="press inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink">
            Alles downloaden
          </a>
        </section>
      ) : null}

      <section aria-labelledby="tweestaps-titel" className="mb-10">
        <h2 id="tweestaps-titel" className="mb-1 text-lg font-semibold">
          Tweestapsverificatie
        </h2>
        <p className="mb-3 text-sm text-muted">Na je wachtwoord vraagt de site een code uit een app op je telefoon.</p>
        <MfaPanel />
      </section>

      <section aria-labelledby="pin-titel" className="mb-10">
        <h2 id="pin-titel" className="mb-1 text-lg font-semibold">
          Pincode
        </h2>
        <p className="mb-3 text-sm text-muted">
          Gevraagd telkens je de app opnieuw opent, of na een minuut op de achtergrond.
        </p>
        <PinPanel active={await pinEnabled()} />
      </section>

      <section aria-labelledby="meldingen-titel" className="mb-10">
        <h2 id="meldingen-titel" className="mb-1 text-lg font-semibold">
          Meldingen
        </h2>
        <p className="mb-3 text-sm text-muted">
          Een seintje op dit toestel bij een nieuwe mail in je AI-postvak en als je assistent iets klaarzet. Reclame
          geeft geen melding.
        </p>
        {push ? (
          <PushPanel publicKey={push.publicKey} />
        ) : (
          <p className="text-sm text-muted">Meldingen zijn nog niet ingesteld op de server.</p>
        )}
      </section>

      <section aria-labelledby="indeling-titel" className="mb-10">
        <h2 id="indeling-titel" className="mb-1 text-lg font-semibold">
          Indeling van Vandaag
        </h2>
        <p className="mb-3 text-sm text-muted">
          Het statuspaneel (draait alles?) blijft altijd bovenaan. Zet de blokken daaronder in de volgorde die jij wil.
          De volgorde geldt op al je toestellen.
        </p>
        <ol className="space-y-2">
          {order.map((id, index) => (
            <li
              key={id}
              className="flex items-center gap-3 card rounded-2xl border border-line bg-panel px-3 py-2"
            >
              <span className="w-5 text-sm tabular-nums text-faint">{index + 1}</span>
              <span className="flex-1 text-[15px]">{SECTION_LABEL[id]}</span>
              <form action={moveTodaySection} className="flex gap-1">
                <input type="hidden" name="id" value={id} />
                <button
                  type="submit"
                  name="direction"
                  value="up"
                  disabled={index === 0}
                  aria-label={`${SECTION_LABEL[id]} omhoog`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <IconArrowUp width={18} height={18} />
                </button>
                <button
                  type="submit"
                  name="direction"
                  value="down"
                  disabled={index === order.length - 1}
                  aria-label={`${SECTION_LABEL[id]} omlaag`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <IconArrowDown width={18} height={18} />
                </button>
              </form>
            </li>
          ))}
        </ol>
      </section>

      {canUse(user, "trading") ? (
      <section aria-labelledby="folders-titel" className="mb-10">
        <h2 id="folders-titel" className="mb-1 text-lg font-semibold">
          Nieuws: welke folders
        </h2>
        <p className="mb-3 text-sm text-muted">
          Kies welke ForexFactory-folders (USD) je op Vandaag ziet. Minstens één blijft aan.
        </p>
        <form action={toggleNewsImpact} className="flex flex-wrap gap-2">
          {IMPACT_IDS.map((id) => {
            const on = impacts.includes(id);
            return (
              <button
                key={id}
                type="submit"
                name="id"
                value={id}
                aria-pressed={on}
                className={cx(
                  "flex h-10 items-center gap-2.5 rounded-lg border px-3 text-sm",
                  on
                    ? "border-accent bg-raised font-semibold text-text"
                    : "border-line text-muted hover:border-line-strong hover:text-text",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "h-3 w-3 rounded-full",
                    id === "high" && "bg-bad",
                    id === "medium" && "bg-orange",
                    id === "low" && "bg-warn",
                    id === "holiday" && "bg-accent",
                    !on && "opacity-40",
                  )}
                />
                {IMPACT_LABEL[id]}
                <span className="text-xs font-normal text-muted">{on ? "aan" : "uit"}</span>
              </button>
            );
          })}
        </form>
      </section>
      ) : null}

      <section aria-labelledby="thema-titel" className="mb-10">
        <h2 id="thema-titel" className="mb-3 text-lg font-semibold">
          Thema
        </h2>
        <form action={setTheme} className="flex gap-2">
          {THEMES.map((t) => (
            <button
              key={t}
              type="submit"
              name="theme"
              value={t}
              aria-pressed={theme === t}
              className={cx(
                "h-10 rounded-lg border px-4 text-sm",
                theme === t
                  ? "border-accent bg-raised font-semibold text-text"
                  : "border-line text-muted hover:border-line-strong hover:text-text",
              )}
            >
              {THEME_LABEL[t]}
            </button>
          ))}
        </form>
      </section>

      <section aria-labelledby="achtergrond-titel" className="mb-10">
        <h2 id="achtergrond-titel" className="mb-3 text-lg font-semibold">
          Achtergrond
        </h2>
        <form action={setBackground} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BACKGROUNDS.map((b) => {
            const p = b[theme];
            const active = background === b.id;
            return (
              <button
                key={b.id}
                type="submit"
                name="background"
                value={b.id}
                aria-pressed={active}
                className={cx(
                  "flex items-center gap-3 rounded-lg border p-2 text-left text-sm",
                  active ? "border-accent bg-raised font-semibold text-text" : "border-line text-muted hover:border-line-strong hover:text-text",
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-12 shrink-0 items-end justify-end rounded-md border p-1"
                  style={{ background: p.ink, borderColor: p.lineStrong }}
                >
                  <span className="h-4 w-7 rounded-sm" style={{ background: p.panel, border: `1px solid ${p.line}` }} />
                </span>
                {b.label}
              </button>
            );
          })}
        </form>
      </section>

      <section aria-labelledby="tekst-titel" className="mb-10">
        <h2 id="tekst-titel" className="mb-3 text-lg font-semibold">
          Tekstkleur
        </h2>
        <form action={setTextTone} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TEXT_TONES.map((t) => {
            const p = textPalette(t.id, theme);
            const active = textTone === t.id;
            return (
              <button
                key={t.id}
                type="submit"
                name="tone"
                value={t.id}
                aria-pressed={active}
                className={cx(
                  "flex items-center gap-3 rounded-lg border p-2 text-left text-sm",
                  active ? "border-accent bg-raised font-semibold text-text" : "border-line text-muted hover:border-line-strong hover:text-text",
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-12 shrink-0 flex-col items-center justify-center rounded-md border leading-none"
                  style={{ background: surface.panel, borderColor: surface.lineStrong }}
                >
                  <span className="text-[15px] font-semibold" style={{ color: p.text }}>
                    Aa
                  </span>
                  <span className="text-[10px]" style={{ color: p.muted }}>
                    aa
                  </span>
                </span>
                {t.label}
              </button>
            );
          })}
        </form>
      </section>

      <section aria-labelledby="accent-titel" className="mb-10">
        <h2 id="accent-titel" className="mb-3 text-lg font-semibold">
          Accentkleur
        </h2>
        <form action={setAccent} className="flex flex-wrap gap-2">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="submit"
              name="accent"
              value={a.id}
              aria-pressed={accent === a.id}
              className={cx(
                "flex h-10 items-center gap-2.5 rounded-lg border px-3 text-sm",
                accent === a.id
                  ? "border-accent bg-raised font-semibold text-text"
                  : "border-line text-muted hover:border-line-strong hover:text-text",
              )}
            >
              <span data-accent={a.id} aria-hidden="true" className="h-4 w-4 rounded-full bg-accent" />
              {a.label}
            </button>
          ))}
          {customAccent ? (
            <button
              type="submit"
              name="accent"
              value="custom"
              aria-pressed={accent === "custom"}
              className={cx(
                "flex h-10 items-center gap-2.5 rounded-lg border px-3 text-sm",
                accent === "custom"
                  ? "border-accent bg-raised font-semibold text-text"
                  : "border-line text-muted hover:border-line-strong hover:text-text",
              )}
            >
              <span aria-hidden="true" className="h-4 w-4 rounded-full" style={{ background: customAccent }} />
              Eigen kleur
            </button>
          ) : null}
        </form>

        <form action={setCustomAccent} className="mt-4 flex flex-wrap items-center gap-2">
          <label htmlFor="eigen-kleur" className="text-sm text-muted">
            Eigen kleur kiezen
          </label>
          <input
            id="eigen-kleur"
            name="color"
            type="color"
            defaultValue={customAccent ?? "#a9b4ff"}
            className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-panel p-1"
          />
          <button
            type="submit"
            className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line"
          >
            Gebruik deze kleur
          </button>
        </form>
        {lowContrastAccent ? (
          <p role="status" className="mt-2 text-sm text-warn">
            Let op: je eigen kleur valt weinig op tegen deze achtergrond. Knoppen blijven leesbaar, maar randen en
            focus zie je minder goed.
          </p>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          De vaste kleuren zijn gekozen zodat alles leesbaar blijft, in donker en in licht. Bij een eigen kleur kiest de
          app zelf zwarte of witte tekst op knoppen.
        </p>
      </section>

      <section aria-labelledby="herstel-titel">
        <h2 id="herstel-titel" className="sr-only">
          Standaard herstellen
        </h2>
        <form action={resetColors}>
          <button
            type="submit"
            className="h-10 rounded-lg border border-line px-3.5 text-sm text-muted hover:border-line-strong hover:text-text"
          >
            Kleuren terug naar standaard
          </button>
        </form>
      </section>
    </>
  );
}
