/** Kop van een sectie: klein HUD-label met index, daaronder de titel. */
export function SectionHeading({ index, label, title, text }: { index: string; label: string; title: string; text?: string }) {
  return (
    <header className="max-w-2xl">
      <p data-decode className="dd-label">
        <span className="font-mono text-dd-cyan">{index}</span> <span aria-hidden="true">/</span> {label}
      </p>
      <h2 data-reveal-title className="mt-3 text-[clamp(28px,4vw,46px)] font-bold leading-[1.1]">
        {title}
      </h2>
      {text ? <p className="mt-4 max-w-[60ch] text-[16.5px] leading-relaxed text-dd-soft">{text}</p> : null}
    </header>
  );
}
