import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import type { Lang } from "@/lib/digital/i18n/routes";

/** Zet [tekst](adres) om in een link. De teksten komen uit onze eigen taalbestanden. */
function Linked({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return part;
    const external = m[2].startsWith("https:");
    return (
      <a key={i} href={m[2]} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={`text-dd-cyan underline underline-offset-4 hover:text-dd-text ${m[2].startsWith("tel:") ? "whitespace-nowrap" : "[overflow-wrap:anywhere]"}`}>
        {m[1]}
      </a>
    );
  });
}

/** Privacyverklaring. Google verwijst hiernaar voor de mailtool: verander het adres niet zomaar. */
export function PrivacyPage({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang].privacy;
  return (
    <main id="content" className="dd-page relative">
      <div data-pose="lezen" className="relative bg-[rgb(4_7_13/0.86)] pb-24 pt-32 sm:pb-32 sm:pt-40">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h1 className="text-balance text-[clamp(28px,4.4vw,54px)] font-bold leading-[1.08] [overflow-wrap:anywhere]">{t.title}</h1>
          <p className="mt-6 max-w-[58ch] text-[17px] leading-relaxed text-dd-soft sm:text-[18.5px]">{t.text}</p>
          <p className="mt-4 text-[15px] text-dd-muted">{t.updated}</p>
          <div className="mt-14 grid gap-14 lg:grid-cols-[17rem_1fr] lg:gap-20">
            <nav aria-label={t.contents} className="self-start lg:sticky lg:top-28">
              <h2 className="!font-rajdhani text-[17px] font-bold">{t.contents}</h2>
              <ul className="mt-2">
                {t.sections.map((s, i) => (
                  <li key={s.title}>
                    <a href={`#p${i + 1}`} className="inline-block py-1.5 text-[15px] leading-snug text-dd-soft transition-colors hover:text-dd-cyan">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="max-w-[72ch] space-y-14">
              {t.sections.map((s, i) => (
                <section key={s.title} id={`p${i + 1}`} className="scroll-mt-28">
                  <h2 className="text-balance text-[clamp(20px,2.4vw,27px)] font-bold leading-tight">{s.title}</h2>
                  <div className="mt-4 space-y-4 text-[16.5px] leading-relaxed text-dd-soft">
                    {s.body.map((p) => (
                      <p key={p}>
                        <Linked text={p} />
                      </p>
                    ))}
                  </div>
                  {s.list.length > 0 ? (
                    <dl className="mt-6 divide-y divide-[rgb(0_229_255/0.18)] border-y border-[rgb(0_229_255/0.18)]">
                      {s.list.map(([name, text]) => (
                        <div key={name} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                          <dt className="font-bold leading-snug">{name}</dt>
                          <dd className="text-[16px] leading-relaxed text-dd-soft">{text}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
