import { PROJECTS } from "@/lib/digital/content";
import { SectionHeading } from "./SectionHeading";

function Device({ kind }: { kind: "laptop" | "phone" | "tablet" }) {
  const frame =
    kind === "phone"
      ? "mx-auto aspect-[9/18] h-full rounded-[22px]"
      : kind === "tablet"
        ? "mx-auto aspect-[4/3] h-[170px] rounded-[16px]"
        : "aspect-[16/10] w-full rounded-[10px]";
  return (
    <div className={`${frame} relative overflow-hidden border border-[rgb(0_229_255/0.4)] bg-[linear-gradient(160deg,#0d1b2e,#050a12)] p-3 shadow-[0_0_40px_-12px_rgb(0_229_255/0.5)]`}>
      <div aria-hidden="true" className="space-y-2 opacity-70">
        <div className="h-2 w-1/3 rounded bg-[rgb(0_229_255/0.5)]" />
        <div className="h-2 w-2/3 rounded bg-[rgb(230_247_255/0.15)]" />
        <div className="h-2 w-1/2 rounded bg-[rgb(230_247_255/0.15)]" />
        <div className="mt-3 h-10 rounded bg-[rgb(59_130_246/0.25)]" />
      </div>
      <span className="absolute inset-x-0 bottom-3 text-center font-mono text-[10.5px] text-dd-muted">[schermafbeelding]</span>
    </div>
  );
}

/** Projecten: zwevende schermen met placeholder-cases. Vervang ze in lib/digital/content.ts. */
export function Projects() {
  return (
    <section id="projecten" data-section="projecten" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading index="03" label="Projecten" title="Recent werk" text="Hier komen onze cases. De plekken hieronder zijn placeholders tot de eerste projecten getoond mogen worden." />
        <ul className="mt-14 grid gap-6 md:grid-cols-3">
          {PROJECTS.map((p, i) => (
            <li key={p.title} data-project className="dd-float" style={{ animationDelay: `${i * -2}s` }}>
              <div className="dd-glass dd-corners rounded-2xl p-5">
                <div className="flex h-[200px] items-center">
                  <Device kind={p.device} />
                </div>
                <p className="dd-label mt-5">{p.kind}</p>
                <h3 className="mt-1 text-[17px] font-bold">{p.title}</h3>
                <p className="mt-2 text-[14.5px] text-dd-muted">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
