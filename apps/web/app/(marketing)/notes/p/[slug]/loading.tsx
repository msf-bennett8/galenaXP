export default function PublicNoteLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 lg:px-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading note…</span>
      <div className="h-3 w-24 animate-pulse rounded bg-secondary" />
      <div className="mt-8 h-12 w-full animate-pulse rounded bg-secondary md:h-16" />
      <div className="mt-2 h-12 w-3/4 animate-pulse rounded bg-secondary md:h-16" />
      <div className="mt-8 space-y-3">
        <div className="h-4 w-full animate-pulse rounded bg-secondary" />
        <div className="h-4 w-11/12 animate-pulse rounded bg-secondary" />
        <div className="h-4 w-10/12 animate-pulse rounded bg-secondary" />
        <div className="h-4 w-full animate-pulse rounded bg-secondary" />
      </div>
    </div>
  );
}
