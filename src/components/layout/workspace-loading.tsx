export function WorkspaceLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-canvas lg:pl-64">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="space-y-2">
          <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-border bg-surface p-5"
            />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-border bg-surface p-5"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
