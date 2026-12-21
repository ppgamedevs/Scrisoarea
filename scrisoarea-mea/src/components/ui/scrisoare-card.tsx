import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { InDeliveryTag, ReservedHoursTag } from "@/components/letters/reserved-tag"
import { LetterCardFrame } from "@/components/ui/letter-card-frame"
import { formatCurrency } from "@/lib/utils"
import { PlayCircle } from "lucide-react"
import { institutionPublicDisplayName } from "@/lib/individual-cases-partner"
import { isNewLetter } from "@/lib/new-letter"

interface ScrisoareCardProps {
    letter: any
}

export function ScrisoareCard({ letter }: ScrisoareCardProps) {
    const target = Number(letter.approvedTargetAmount ?? letter.targetAmount)
    const percent = target > 0
        ? Math.min(100, Math.round((Number(letter.collectedAmount) / target) * 100))
        : 0
    const remaining = Math.max(0, target - Number(letter.collectedAmount))
    const isExternallyFulfilled =
        letter.moderationStatus === "externally_fulfilled" ||
        letter.status === "EXTERN_FULFILLED" ||
        Boolean(letter.externallyFulfilledAt)
    const isFunded =
        !isExternallyFulfilled &&
        (letter.status === "FINANTAT" ||
            letter.status === "IN_ACHIZITIE" ||
            letter.status === "LIVRAT" ||
            letter.status === "INCHIS" ||
            percent >= 100)
    const institution = letter.institution
    const isVideo = letter.mediaType === "VIDEO"
    const claims = Array.isArray(letter.fulfillmentClaims) ? letter.fulfillmentClaims : []
    const inDelivery = claims.some((claim: { status?: string }) => claim.status === "SHIPPED" || claim.status === "COMPLETED")
    const pendingClaim = claims.find((claim: { status?: string; expiresAt?: string | Date }) => {
        if (claim.status && claim.status !== "PENDING") return false
        if (!claim.expiresAt) return false
        return new Date(claim.expiresAt).getTime() > Date.now()
    })
    const reservedUntil = !inDelivery && pendingClaim?.expiresAt ? new Date(pendingClaim.expiresAt).toISOString() : null
    const showNewTag = isNewLetter(letter)
    const href = `/scrisori/${letter.slug || letter.id}`

    return (
        <LetterCardFrame className="relative flex h-full flex-col overflow-hidden rounded-xl border border-[var(--pastel-lavender)]/30 bg-[var(--pastel-cream)] shadow-sm transition-all hover:shadow-md group">
            <Link href={href} className="absolute inset-0 z-0">
                <span className="sr-only">Citește povestea ✨</span>
            </Link>

            <div className="flex md:flex-col">
                <div className="relative h-28 w-28 shrink-0 overflow-hidden bg-neutral-100 pointer-events-none md:aspect-[16/10] md:h-auto md:w-full">
                    {isVideo ? (
                        <video
                            src={letter.originalImgUrl}
                            className="h-full w-full object-cover md:transition-transform md:duration-500 md:group-hover:scale-105"
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            poster={letter.originalImgUrl.replace(".mp4", "_thumb.jpg")}
                        />
                    ) : (
                        <img
                            src={letter.originalImgUrl}
                            className="h-full w-full object-cover md:transition-transform md:duration-500 md:group-hover:scale-105"
                            alt={`Dorința lui ${letter.childFirstName}`}
                            loading="lazy"
                            decoding="async"
                        />
                    )}

                    {isVideo && (
                        <div className="absolute inset-0 hidden items-center justify-center bg-black/10 md:flex">
                            <PlayCircle className="h-10 w-10 text-white/90 drop-shadow-md" />
                        </div>
                    )}

                    {(showNewTag || inDelivery || reservedUntil) && (
                        <div className="absolute top-1.5 left-1.5 z-20 flex flex-col items-start gap-1">
                            {showNewTag && (
                                <Badge className="border-none bg-teal-700 px-1.5 py-0 text-[10px] text-white hover:bg-teal-700">Nou</Badge>
                            )}
                            {inDelivery ? <InDeliveryTag /> : reservedUntil ? <ReservedHoursTag expiresAt={reservedUntil} /> : null}
                        </div>
                    )}
                    {isExternallyFulfilled && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-amber-500/25">
                            <span className="rounded-full bg-amber-700 px-2 py-0.5 text-[10px] font-bold text-white">Extern</span>
                        </div>
                    )}
                    {isFunded && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-emerald-500/20">
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">Împlinită</span>
                        </div>
                    )}
                </div>

                <div className="relative z-10 flex min-w-0 flex-1 flex-col p-3 pointer-events-none md:p-5">
                    <div className="mb-1 flex items-start justify-between gap-2">
                        <Link href={href} className="pointer-events-auto text-base font-bold text-slate-900 hover:underline md:text-lg">
                            {letter.childFirstName}, {letter.childAge} ani
                        </Link>
                        <Badge variant="secondary" className="shrink-0 border-transparent bg-slate-100 text-[10px] text-slate-600 md:text-xs">{letter.category}</Badge>
                    </div>

                    {institution && (
                        <div className="mb-1.5 flex items-center gap-1 text-[11px] text-slate-500 md:mb-3 md:text-xs">
                            <span className="hidden md:inline">Poveste adusă de</span>
                            {institution.slug ? (
                                <Link href={`/partener/${institution.slug}`} className="pointer-events-auto truncate font-medium text-slate-700 hover:text-blue-600 hover:underline">
                                    {institutionPublicDisplayName(institution)}
                                </Link>
                            ) : (
                                <span className="truncate font-medium text-slate-700">{institutionPublicDisplayName(institution)}</span>
                            )}
                        </div>
                    )}

                    <p className="mb-2 line-clamp-2 text-sm leading-snug text-slate-600 md:mb-4 md:leading-relaxed">
                        {letter.childStory || "O poveste specială..."}
                    </p>

                    <div className="mt-auto">
                        <div className="mb-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 md:h-2">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }}></div>
                        </div>
                        <div className="flex justify-between text-xs font-medium text-slate-500">
                            <span className="font-semibold text-slate-900">{formatCurrency(remaining)} rămași</span>
                            <span>din {formatCurrency(target)}</span>
                        </div>
                    </div>
                </div>
            </div>
        </LetterCardFrame>
    )
}
