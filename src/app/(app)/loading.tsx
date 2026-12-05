export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Laden" className="space-y-4">
      <div className="skeleton h-3 w-28 rounded" />
      <div className="skeleton h-9 w-2/3 rounded-lg" />
      <div className="skeleton h-4 w-1/2 rounded" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="skeleton h-64 rounded-2xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
      <div className="skeleton h-12 rounded-xl" />
      <div className="skeleton h-12 rounded-xl opacity-80" />
      <div className="skeleton h-12 rounded-xl opacity-60" />
    </div>
  );
}
