import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-ink font-semibold hover:bg-accent-hover shadow-[0_8px_20px_-10px_var(--color-accent)] disabled:opacity-60",
  secondary:
    "bg-transparent text-text border border-line-strong hover:border-accent hover:bg-raised disabled:opacity-60",
  ghost: "text-muted hover:text-text hover:bg-raised disabled:opacity-60",
  danger:
    "text-bad border border-bad/40 hover:bg-bad/10 disabled:opacity-60",
};

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={cx(
        "press inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium disabled:cursor-not-allowed md:h-10",
        buttonStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        "h-11 w-full rounded-lg border border-line-strong bg-ink px-3.5 text-[15px] text-text placeholder:text-faint",
        "hover:border-line-strong focus:border-accent focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function FormMessage({
  tone,
  children,
}: {
  tone: "error" | "info";
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error"
          ? "border-bad/40 bg-bad/10 text-bad-text"
          : "border-line bg-raised text-text",
      )}
    >
      {children}
    </p>
  );
}

export function PageHeader({
  title,
  eyebrow,
  actions,
  children,
}: {
  title: string;
  /** Klein label boven de titel, bv. "Verdienen". */
  eyebrow?: string;
  /** Knoppen rechts naast de titel. */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[32px]">{title}</h1>
        {children ? <div className="mt-1.5 max-w-2xl text-[14.5px] text-muted sm:text-[15px]">{children}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
