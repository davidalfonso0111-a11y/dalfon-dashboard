import type { ReactNode } from "react";

/** Holografisch glaspaneel met hoekmarkeringen en een optionele titelbalk met meetwaarde. */
export function GlassPanel({
  title,
  readout,
  children,
  className = "",
}: {
  title?: string;
  readout?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`dd-glass dd-corners rounded-xl ${className}`}>
      {title || readout ? (
        <div className="flex items-center justify-between gap-3 border-b border-[rgb(0_229_255/0.15)] px-4 py-2.5">
          {title ? <span className="dd-label">{title}</span> : <span />}
          {readout ? <span className="dd-readout">{readout}</span> : null}
        </div>
      ) : null}
      <div className="p-4">{children}</div>
    </div>
  );
}
