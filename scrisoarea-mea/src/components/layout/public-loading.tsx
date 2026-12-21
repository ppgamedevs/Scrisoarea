export function PublicLoading({ message = "Se încarcă pagina…" }: { message?: string }) {
    return (
        <section aria-busy="true" className="mx-auto max-w-7xl px-5 pb-10 pt-5 sm:px-8 lg:px-12">
            <p role="status" className="text-sm font-medium text-muted-foreground">{message}</p>
            <div aria-hidden="true" className="mt-4 max-w-2xl space-y-3">
                <div className="h-6 w-2/5 rounded-full bg-secondary" />
                <div className="h-3 w-full rounded-full bg-secondary" />
                <div className="h-3 w-4/5 rounded-full bg-secondary" />
            </div>
        </section>
    )
}
