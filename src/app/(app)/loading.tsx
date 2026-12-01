export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Laden" className="animate-pulse space-y-4">
      <div className="h-4 w-40 rounded bg-panel" />
      <div className="h-10 w-3/4 rounded bg-panel" />
      <div className="mt-10 h-14 rounded-xl bg-panel" />
      <div className="h-10 rounded-lg bg-panel/70" />
      <div className="h-10 rounded-lg bg-panel/70" />
    </div>
  );
}
