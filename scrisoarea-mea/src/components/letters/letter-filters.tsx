"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Dialog } from "radix-ui"
import { SlidersHorizontal, X } from "lucide-react"

const CATEGORIES = [
    { value: "all", label: "Toate categoriile" },
    { value: "EDUCATIE", label: "Educație" },
    { value: "IMBRACAMINTE", label: "Îmbrăcăminte" },
    { value: "JUCARII", label: "Jucării" },
    { value: "SPORT", label: "Sport" },
    { value: "ARTISTIC", label: "Artistic" },
    { value: "PROVIZII", label: "Alimente/Igienă" },
    { value: "MEDICAL", label: "Medical" },
    { value: "ALTCEVA", label: "Altele" },
]

const QUICK_STATUSES = [
    { value: "NOU", label: "Nou" },
    { value: "ACTIV", label: "Activ" },
    { value: "FINANTAT", label: "Complet" },
]

const STATUSES = [
    { value: "all", label: "Oricare" },
    { value: "NOU", label: "Nou" },
    { value: "ACTIV", label: "Activ" },
    { value: "PARTIAL", label: "Finanțat parțial" },
    { value: "FINANTAT", label: "Complet" },
]

function normalizeStatus(value: string | null) {
    if (value === "INCHIS") return "FINANTAT"
    return value || "ACTIV"
}

const SORTS = [
    { value: "newest", label: "Cele mai noi" },
    { value: "remaining", label: "Suma rămasă" },
]

export function LetterFilters({ resultCount }: { resultCount?: number }) {
    const router = useRouter()
    const searchParams = useSearchParams()

    const [q, setQ] = useState(searchParams.get("q") || "")
    const [category, setCategory] = useState(searchParams.get("category") || "all")
    const [status, setStatus] = useState(normalizeStatus(searchParams.get("status")))
    const [sort, setSort] = useState(searchParams.get("sort") || "newest")
    const [sheetOpen, setSheetOpen] = useState(false)
    const [draftCategory, setDraftCategory] = useState(category)
    const [draftStatus, setDraftStatus] = useState(status)

    const chips = [
        q ? { key: "q", label: q } : null,
        category !== "all" ? { key: "category", label: CATEGORIES.find((item) => item.value === category)?.label || category } : null,
        status !== "ACTIV" ? { key: "status", label: STATUSES.find((item) => item.value === status)?.label || status } : null,
        sort !== "newest" ? { key: "sort", label: SORTS.find((item) => item.value === sort)?.label || sort } : null,
    ].filter(Boolean) as { key: string; label: string }[]

    const activeFiltersCount = chips.length

    function applyFilters(next?: { q?: string; category?: string; status?: string; sort?: string }) {
        const finalQ = next?.q !== undefined ? next.q : q
        const finalCat = next?.category !== undefined ? next.category : category
        const finalStatus = next?.status !== undefined ? next.status : status
        const finalSort = next?.sort !== undefined ? next.sort : sort
        const params = new URLSearchParams()
        if (finalQ) params.set("q", finalQ)
        if (finalCat && finalCat !== "all") params.set("category", finalCat)
        if (finalStatus && finalStatus !== "ACTIV") params.set("status", finalStatus)
        if (finalSort && finalSort !== "newest") params.set("sort", finalSort)
        const query = params.toString()
        router.push(query ? `/scrisori?${query}` : "/scrisori", { scroll: false })
    }

    function reset() {
        setQ("")
        setCategory("all")
        setStatus("ACTIV")
        setSort("newest")
        router.push("/scrisori", { scroll: false })
    }

    function removeChip(key: string) {
        if (key === "q") {
            setQ("")
            applyFilters({ q: "" })
        }
        if (key === "category") {
            setCategory("all")
            applyFilters({ category: "all" })
        }
        if (key === "status") {
            setStatus("ACTIV")
            applyFilters({ status: "ACTIV" })
        }
        if (key === "sort") {
            setSort("newest")
            applyFilters({ sort: "newest" })
        }
    }

    return (
        <div className="mb-3 md:mb-8">
            <div className="md:hidden space-y-2">
                <Input
                    placeholder="Caută o scrisoare..."
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && applyFilters()}
                    onBlur={() => {
                        if ((searchParams.get("q") || "") !== q) applyFilters()
                    }}
                    className="h-11"
                />
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 min-w-0 px-2"
                        onClick={() => {
                            setDraftCategory(category)
                            setDraftStatus(status)
                            setSheetOpen(true)
                        }}
                    >
                        <SlidersHorizontal className="size-4 shrink-0" />
                        <span className="truncate">Filtre{activeFiltersCount ? ` (${activeFiltersCount})` : ""}</span>
                    </Button>
                    <select
                        aria-label="Sortează"
                        value={sort}
                        onChange={(event) => {
                            const value = event.target.value
                            setSort(value)
                            applyFilters({ sort: value })
                        }}
                        className="min-h-11 min-w-0 w-full rounded-md border border-border bg-card px-2 text-sm text-foreground"
                    >
                        {SORTS.map((item) => (
                            <option key={item.value} value={item.value}>{item.label}</option>
                        ))}
                    </select>
                    <Button type="button" variant="ghost" className="min-h-11 px-2.5" onClick={reset}>
                        Reset
                    </Button>
                </div>
                {chips.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        {chips.map((chip) => (
                            <button
                                key={chip.key}
                                type="button"
                                onClick={() => removeChip(chip.key)}
                                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground"
                            >
                                {chip.label}
                                <X className="size-3" />
                            </button>
                        ))}
                    </div>
                )}
                {typeof resultCount === "number" && (
                    <p className="text-xs text-muted-foreground">{resultCount} {resultCount === 1 ? "scrisoare" : "scrisori"}</p>
                )}
            </div>

            <div className="hidden md:block overflow-hidden rounded-xl border border-slate-100 bg-[var(--pastel-cream)] shadow-sm">
                <div className="flex flex-wrap items-center gap-2 border-b bg-[var(--pastel-sage)]/30 p-4">
                    <span className="mr-2 text-xs font-bold uppercase text-slate-500">Filtre Rapide:</span>
                    {QUICK_STATUSES.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            onClick={() => {
                                setStatus(item.value)
                                applyFilters({ status: item.value })
                            }}
                            className={`min-h-11 rounded-full border px-3 text-sm ${status === item.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}
                        >
                            {item.label}
                        </button>
                    ))}
                    {activeFiltersCount > 0 && (
                        <Button variant="ghost" size="sm" onClick={reset} className="ml-auto min-h-11 px-3 text-xs text-red-500">
                            <X className="mr-1 h-3 w-3" /> Resetează
                        </Button>
                    )}
                </div>
                <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-4">
                    <div className="md:col-span-2">
                        <Input
                            placeholder="Caută (nume, obiect, oraș)..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
                        />
                    </div>
                    <Select value={category} onValueChange={(value) => { setCategory(value); applyFilters({ category: value }) }}>
                        <SelectTrigger><SelectValue placeholder="Categorie" /></SelectTrigger>
                        <SelectContent>
                            {CATEGORIES.map((item) => (
                                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={status} onValueChange={(value) => { setStatus(value); applyFilters({ status: value }) }}>
                        <SelectTrigger>
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                            {STATUSES.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.value === "all" ? "Status: Oricare" : item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/45 md:hidden" />
                    <Dialog.Content className="fixed inset-x-0 bottom-0 z-[81] max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl md:hidden">
                        <div className="mb-3 flex items-center justify-between">
                            <div>
                                <Dialog.Title className="text-lg font-bold text-foreground">Filtre</Dialog.Title>
                                <Dialog.Description className="sr-only">Alege categoria și statusul scrisorilor, apoi aplică filtrele.</Dialog.Description>
                            </div>
                            <Dialog.Close asChild>
                                <Button type="button" variant="ghost" size="icon" aria-label="Închide filtrele" className="size-11">
                                    <X className="size-5" />
                                </Button>
                            </Dialog.Close>
                        </div>
                        <div className="space-y-3">
                            <label className="block text-sm font-medium text-foreground" htmlFor="mobile-filter-category">Categorie</label>
                            <select
                                id="mobile-filter-category"
                                value={draftCategory}
                                onChange={(event) => setDraftCategory(event.target.value)}
                                className="min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground"
                            >
                                {CATEGORIES.map((item) => (
                                    <option key={item.value} value={item.value}>{item.label}</option>
                                ))}
                            </select>
                            <label className="block text-sm font-medium text-foreground" htmlFor="mobile-filter-status">Status</label>
                            <select
                                id="mobile-filter-status"
                                value={draftStatus}
                                onChange={(event) => setDraftStatus(event.target.value)}
                                className="min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground"
                            >
                                {STATUSES.map((item) => (
                                    <option key={item.value} value={item.value}>{item.label}</option>
                                ))}
                            </select>
                        </div>
                        <Button
                            type="button"
                            className="mt-4 min-h-11 w-full bg-primary text-primary-foreground hover:bg-[var(--vph-clay-hover)]"
                            onClick={() => {
                                setCategory(draftCategory)
                                setStatus(draftStatus)
                                applyFilters({ category: draftCategory, status: draftStatus })
                                setSheetOpen(false)
                            }}
                        >
                            Aplică filtrele
                        </Button>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </div>
    )
}
