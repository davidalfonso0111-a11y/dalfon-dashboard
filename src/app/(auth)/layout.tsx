import { Brand } from "@/components/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Brand className="mb-8" />
        <div className="card rounded-2xl border border-line bg-panel p-6 shadow-[inset_0_3px_0_var(--color-accent)]">
          {children}
        </div>
        <p className="mt-6 text-center font-display text-[10px] font-semibold uppercase tracking-[0.24em] text-faint">
          Dalfon Digital Technologies · Building the future, digitally.
        </p>
      </div>
    </main>
  );
}
