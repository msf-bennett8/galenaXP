export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-dvh flex items-center justify-center bg-[var(--bgPrimary)] text-[var(--textPrimary)] p-6"
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-8 w-8 rounded-full border-2 border-[var(--border)] border-t-[var(--accentPrimary)] animate-spin motion-reduce:animate-none motion-reduce:border-[var(--accentPrimary)]"
          aria-hidden
        />
        <p className="text-pos-caption text-[var(--textMuted)]">Loading…</p>
      </div>
    </div>
  );
}
