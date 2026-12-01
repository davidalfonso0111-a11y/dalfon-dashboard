export function LoadError({ what }: { what: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-4 text-[15px]"
    >
      <p className="font-medium text-bad-text">{what} konden niet geladen worden.</p>
      <p className="mt-1 text-muted">
        De database antwoordde niet zoals verwacht. Vernieuw de pagina; lukt het
        dan nog niet, kijk dan in Supabase of het project gepauzeerd is.
      </p>
    </div>
  );
}
