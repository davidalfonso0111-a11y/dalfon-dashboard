"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  // Bewust geen foutdetails tonen: die kunnen interne informatie bevatten.
  return (
    <div role="alert" className="rounded-xl border border-bad/40 bg-bad/10 p-5">
      <p className="font-medium text-bad-text">Deze pagina kon niet geladen worden.</p>
      <p className="mt-1 text-muted">Probeer het opnieuw. De details staan in de Vercel-logs.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 h-10 rounded-lg bg-raised px-4 text-sm hover:bg-line"
      >
        Opnieuw proberen
      </button>
    </div>
  );
}
