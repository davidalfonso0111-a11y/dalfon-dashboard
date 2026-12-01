import { PageHeader } from "@/components/ui";

export function ComingSoon({
  title,
  phase,
  children,
}: {
  title: string;
  phase: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} />
      <div className="rounded-xl border border-dashed border-line px-5 py-8">
        <p className="font-medium">Komt in fase {phase}</p>
        <div className="mt-2 max-w-prose text-muted">{children}</div>
      </div>
    </>
  );
}
