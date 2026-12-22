import type { ReactNode } from "react";
import type { PoseName } from "@/lib/digital/director";
import { CssCore } from "./CssCore";

/** Kop van een binnenpagina. De kern staat op gsm boven de tekst en op grote schermen ernaast. */
export function PageHeader({ pose, title, text, children, above }: { pose: PoseName; title: string; text: string; children?: ReactNode; above?: ReactNode }) {
  return (
    <section data-pose={pose} className="relative flex min-h-[86svh] flex-col justify-end pb-16 pt-[42svh] lg:min-h-[82svh] lg:justify-center lg:pb-20 lg:pt-28">
      <CssCore />
      <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="max-w-[38rem]">
          {above}
          <h1 className="text-balance text-[clamp(32px,4.4vw,58px)] font-bold leading-[1.06] [text-shadow:0_2px_28px_rgb(4_7_13/0.95),0_0_2px_rgb(4_7_13/0.8)]">{title}</h1>
          <p className="mt-6 max-w-[50ch] text-[17px] leading-relaxed text-dd-soft [text-shadow:0_1px_14px_rgb(4_7_13/1)] sm:text-[18.5px]">{text}</p>
          {children ? <div className="mt-9 flex flex-wrap gap-3">{children}</div> : null}
        </div>
      </div>
    </section>
  );
}
