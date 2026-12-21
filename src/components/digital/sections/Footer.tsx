import { COMPANY } from "@/lib/digital/content";
import { Wordmark } from "../Wordmark";

export function Footer() {
  return (
    <footer className="relative border-t border-[rgb(0_229_255/0.15)] py-10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 sm:px-8">
        <Wordmark />
        <p className="font-mono text-[12px] text-dd-muted">
          © {new Date().getFullYear()} {COMPANY.name} {COMPANY.sub} · {COMPANY.city} ·{" "}
          <a href={`mailto:${COMPANY.email}`} className="hover:text-dd-cyan">
            {COMPANY.email}
          </a>
        </p>
      </div>
    </footer>
  );
}
