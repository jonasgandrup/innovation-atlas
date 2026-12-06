export function LoadingScreen({ bytes, error }: { bytes: number; error?: string }) {
  return (
    <main className="fixed inset-0 grid place-items-center bg-background text-foreground">
      <div className="text-center">
        <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.03em]">Innovation Atlas</h1>
        {error ? (
          <p className="mt-3 text-[15px] text-muted-foreground">Couldn’t load the map data: {error}</p>
        ) : (
          <>
            <p className="mt-2 text-[15px] text-muted-foreground">Gathering humanity’s inventions…</p>
            <div className="mx-auto mt-5 h-1 w-48 overflow-hidden rounded-full bg-[var(--fill-strong)]">
              <div className="h-full rounded-full bg-foreground/70 transition-[width] duration-300" style={{ width: `${Math.min(96, 8 + (bytes / 1_400_000) * 88)}%` }} />
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground tabular">{bytes ? `${(bytes / 1024).toFixed(0)} KB received` : " "}</p>
          </>
        )}
      </div>
    </main>
  );
}
