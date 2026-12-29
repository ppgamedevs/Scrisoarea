import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { InDeliveryTag, ReservedHoursTag } from "@/components/letters/reserved-tag"
import { LetterCardFrame } from "@/components/ui/letter-card-frame"
import { formatCurrency } from "@/lib/utils"
import { PlayCircle } from "lucide-react"
import type { Scrisoare } from "@prisma/client"
import { giftAction, giftCategory } from "@/lib/landing-letter-labels"
import { isNewLetter } from "@/lib/new-letter"
import { publicFulfillmentLabel } from "@/lib/ngo-fulfillment"
import { hasVerifiedPublicImpactProof } from "@/lib/impact-display"
import { acceptsMoneyDonation } from "@/lib/surplus-policy"

interface ScrisoareCardProps {
    letter: Scrisoare & {
        campaign?: object | null
        proofs?: { moderationStatus: string; url: string }[]
        fulfillmentClaims?: { status?: string; expiresAt?: string | Date }[]
    }
}

export function ScrisoareCard({ letter }: ScrisoareCardProps) {
    const target = Number(letter.approvedTargetAmount ?? letter.targetAmount)
    const collected = Math.max(0, Number(letter.collectedAmount))
    const percent = target > 0
        ? Math.max(0, Math.min(100, (collected / target) * 100))
        : 0
    const isExternallyFulfilled =
        letter.moderationStatus === "externally_fulfilled" ||
        letter.status === "EXTERN_FULFILLED" ||
        Boolean(letter.externallyFulfilledAt)
    const fulfillmentLabel = publicFulfillmentLabel(letter)
    const isFunded =
        !isExternallyFulfilled &&
        (Boolean(fulfillmentLabel) ||
            letter.status === "FINANTAT" ||
            letter.status === "IN_ACHIZITIE" ||
            letter.status === "EXPEDIATA" ||
            letter.status === "LIVRAT" ||
            letter.status === "INCHIS" ||
            percent >= 100)
    const verifiedProof = hasVerifiedPublicImpactProof(letter)
    const awaitingProof = !verifiedProof && (isFunded || isExternallyFulfilled || letter.moderationStatus === "fulfilled")
    const isVideo = letter.mediaType === 'VIDEO'
    const claims = Array.isArray(letter.fulfillmentClaims) ? letter.fulfillmentClaims : []
    const inDelivery = !verifiedProof && claims.some((claim: { status?: string }) => claim.status === "SHIPPED" || claim.status === "COMPLETED")
    // Both callers load only live pending reservations via pendingReservationInclude().
    const pendingClaim = claims.find((claim: { status?: string; expiresAt?: string | Date }) => {
        if (claim.status && claim.status !== "PENDING") return false
        if (!claim.expiresAt) return false
        return Number.isFinite(new Date(claim.expiresAt).getTime())
    })
    const reservedUntil = !verifiedProof && !awaitingProof && !inDelivery && pendingClaim?.expiresAt ? new Date(pendingClaim.expiresAt).toISOString() : null
    const showNewTag = !awaitingProof && !verifiedProof && isNewLetter(letter)
    const href = `/scrisori/${letter.slug || letter.id}`
    const remaining = Math.max(0, target - collected)
    const action = awaitingProof && acceptsMoneyDonation(letter)
        ? "Donează în continuare"
        : awaitingProof || verifiedProof || reservedUntil || inDelivery
          ? "Vezi povestea"
          : giftAction(letter.childFirstName)

    return (
        <LetterCardFrame className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none">
            <div className="flex md:flex-col">
            <div className="relative m-3 h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary md:mb-0 md:h-auto md:w-auto md:aspect-[16/10] md:max-h-none">
                {isVideo ? (
                    <video
                        src={letter.originalImgUrl}
                        className="h-full w-full object-contain saturate-[.84] sepia-[.09]"
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        poster={letter.originalImgUrl.replace('.mp4', '_thumb.jpg')} // Optimistic attempt, fallback to first frame
                    />
                ) : (
                    // Preserve existing approved media URLs, including partner uploads.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={letter.originalImgUrl} loading="lazy" decoding="async" className="h-full w-full object-contain saturate-[.84] sepia-[.09]" alt={`Scrisoare: ${letter.childFirstName}`} />
                )}

                {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/10 pointer-events-none group-hover:opacity-0 transition-opacity duration-300">
                        <PlayCircle className="w-12 h-12 text-white/90 drop-shadow-md" />
                    </div>
                )}

                {(showNewTag || inDelivery || reservedUntil) && (
                    <div className="absolute top-2 left-2 z-20 flex flex-col items-start gap-1">
                        {showNewTag && (
                            <Badge className="border-none bg-[var(--vph-pine)] text-white hover:bg-[var(--vph-pine)]">Nou</Badge>
                        )}
                        {inDelivery ? <InDeliveryTag /> : reservedUntil ? <ReservedHoursTag expiresAt={reservedUntil} /> : null}
                    </div>
                )}
                {letter.campaign && (
                    <div className="absolute top-2 right-2 bg-purple-600 text-white text-[10px] font-bold px-2 py-1 rounded z-10 shadow-sm">
                        ⚡ Dublăm bucuria
                    </div>
                )}
                {/* Status appears in the text area so the letter stays readable on mobile. */}
            </div>
            <div className="flex min-w-0 flex-1 flex-col p-3 md:p-5">
                <div className="mb-1 md:mb-3">
                    <Badge variant="secondary" className="mb-1 max-w-full whitespace-normal border-transparent bg-secondary text-xs font-medium text-secondary-foreground hover:bg-secondary md:mb-2">
                        {giftCategory(letter)}
                    </Badge>
                    {verifiedProof ? (
                        <p className="mb-1 text-xs font-semibold text-emerald-800">{fulfillmentLabel || "Dorință împlinită cu dovadă"}</p>
                    ) : awaitingProof ? (
                        <p className="mb-1 text-xs font-semibold leading-snug text-amber-900">{fulfillmentLabel || (isExternallyFulfilled ? "Îndeplinită extern · În așteptarea dovezii" : "Finanțată · În așteptarea dovezii")}</p>
                    ) : null}
                    <h3 className="text-base font-bold tracking-tight text-foreground md:text-xl">{letter.childFirstName}, {letter.childAge} ani</h3>
                </div>
                {letter.childStory ? <p className="mb-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground md:mb-5">{letter.childStory}</p> : null}
                <div className="mt-auto">
                    {!verifiedProof && !isExternallyFulfilled ? <p className="text-sm font-semibold text-foreground md:hidden">{awaitingProof ? `${formatCurrency(collected)} strânși` : `${formatCurrency(remaining)} rămași`}</p> : null}
                    {!verifiedProof && !isExternallyFulfilled ? <div className="mt-1 hidden grid-cols-[auto_minmax(1.75rem,1fr)_auto] items-center gap-2 text-xs font-medium tabular-nums text-muted-foreground md:mt-0 md:grid">
                        <span className="font-semibold text-foreground">{formatCurrency(collected)}</span>
                        <div role="progressbar" aria-label="Progresul donațiilor" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}
                            className="h-1.5 min-w-0 overflow-hidden rounded-full bg-secondary">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="text-right">necesar {formatCurrency(target)}</span>
                    </div> : null}
                    {isExternallyFulfilled && collected > 0 ? (
                        <p className="mt-2 text-xs leading-snug text-amber-800">{formatCurrency(collected)} strânși înainte de îndeplinirea externă au fost transferați în Fondul pentru alte dorințe.</p>
                    ) : null}
                    <Link href={href} className="mt-2 flex min-h-11 items-center gap-2 rounded-sm border-t border-border pt-2 text-[0.8rem] font-semibold leading-snug text-primary underline-offset-4 after:absolute after:inset-0 after:z-30 after:rounded-2xl after:content-[''] group-hover:underline focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring md:mt-4 md:pt-3 md:text-sm">
                        {action} <span aria-hidden="true">→</span>
                    </Link>
                </div>
            </div>
            </div>
        </LetterCardFrame>
    )
}
