export default function Loading() {
  return (
    <div className="space-y-3">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-14 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ))}
    </div>
  );
}
