/** Kop van een sectie: titel met een korte inleiding. */
export function SectionHeading({ title, text }: { title: string; text?: string }) {
  return (
    <header data-reveal className="max-w-2xl">
      <h2 className="text-balance text-[clamp(26px,3.6vw,42px)] font-bold leading-[1.12]">{title}</h2>
      {text ? <p className="mt-4 max-w-[60ch] text-[16.5px] leading-relaxed text-dd-soft">{text}</p> : null}
    </header>
  );
}
