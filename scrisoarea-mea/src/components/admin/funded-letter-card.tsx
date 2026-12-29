"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ProofPreview } from "@/components/admin/proof-preview"
import { approveNgoProof, uploadNgoProof } from "@/app/actions/ngo-fulfillment-actions"
import { formatCurrency } from "@/lib/utils"
import { isActiveProof, isVideoProof, MAX_PROOF_IMAGES, MAX_PROOF_VIDEOS, proofMediaType } from "@/lib/proof-media"

const IMAGE_LIMIT = 4.5 * 1024 * 1024
const VIDEO_LIMIT = 100 * 1024 * 1024

export type FundedContributor = {
    name: string
    amount: number
    date: string | null
}

export type FundedLetterCardData = {
    letterId: string
    publicCode: string
    slug: string | null
    childFirstName: string
    institutionName: string
    collected: number
    target: number
    proofApproved: boolean
    contributors: FundedContributor[]
    proofs: { id: string; url: string; type: string; moderationStatus: string }[]
}

export function FundedLetterCard({ data }: { data: FundedLetterCardData }) {
    const [uploadError, setUploadError] = useState("")
    const [uploading, setUploading] = useState(false)
    const [approvingId, setApprovingId] = useState<string | null>(null)
    const activeProofs = data.proofs.filter((proof) => isActiveProof(proof.moderationStatus))
    const activeVideos = activeProofs.filter((proof) => isVideoProof(proof.type, proof.url))
    const activeImages = activeProofs.filter((proof) => !isVideoProof(proof.type, proof.url))

    async function onUploadProof(file: File) {
        setUploadError("")
        const isVideo = proofMediaType(file) === "VIDEO"
        const isImage = !isVideo && (file.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|avif)$/i.test(file.name))
        if (!isVideo && !isImage) {
            setUploadError("Sunt acceptate doar poze sau video.")
            return
        }
        if (isVideo && activeVideos.length >= MAX_PROOF_VIDEOS) {
            setUploadError("Poți încărca un singur videoclip.")
            return
        }
        if (isImage && activeImages.length >= MAX_PROOF_IMAGES) {
            setUploadError("Poți încărca maximum 3 imagini.")
            return
        }
        if (isImage && file.size > IMAGE_LIMIT) {
            setUploadError("Imaginea este prea mare (maxim 4.5MB).")
            return
        }
        if (isVideo && file.size > VIDEO_LIMIT) {
            setUploadError("Video-ul este prea mare (maxim 100MB).")
            return
        }

        setUploading(true)
        try {
            const payload = new FormData()
            payload.set("mediaType", isVideo ? "VIDEO" : "PHOTO")
            try {
                const { upload } = await import("@vercel/blob/client")
                const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
                const blob = await upload(`proofs/${crypto.randomUUID()}-${safeName}`, file, {
                    access: "public",
                    handleUploadUrl: "/api/upload",
                })
                payload.set("mediaUrl", blob.url)
            } catch {
                const body = new FormData()
                body.set("file", file)
                const response = await fetch("/api/proofs/upload", { method: "POST", body })
                const json = (await response.json().catch(() => null)) as
                    | { url?: string; type?: string; error?: string }
                    | null
                if (!response.ok || !json?.url) {
                    throw new Error(json?.error || "Încărcarea a eșuat.")
                }
                payload.set("mediaUrl", json.url)
                if (json.type === "VIDEO" || json.type === "PHOTO") {
                    payload.set("mediaType", json.type)
                }
            }
            const result = await uploadNgoProof(data.letterId, payload)
            if (!result.ok) throw new Error(result.error)
            toast.success("Dovadă încărcată. Așteaptă moderarea.")
            window.location.reload()
        } catch (error) {
            setUploadError(error instanceof Error ? error.message : "Eroare la încărcare.")
        } finally {
            setUploading(false)
        }
    }

    async function onApprove(proofId: string) {
        setApprovingId(proofId)
        try {
            const result = await approveNgoProof(proofId)
            if (!result.ok) throw new Error(result.error)
            toast.success("Dovada a fost aprobată.")
            window.location.reload()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Dovada nu a putut fi aprobată.")
        } finally {
            setApprovingId(null)
        }
    }

    return (
        <article className="rounded-xl border bg-white p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                    <p className="font-bold text-slate-900 text-base sm:text-lg">
                        {data.childFirstName}{" "}
                        <span className="font-mono text-sm font-normal text-slate-500">({data.publicCode})</span>
                    </p>
                    <p className="text-sm text-slate-600">{data.institutionName}</p>
                    <p className="text-sm text-slate-700">
                        {formatCurrency(data.collected)} din {formatCurrency(data.target)}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                    <Button asChild size="sm" variant="outline" className="min-h-11">
                        <Link href={`/admin/scrisori/${data.letterId}`}>Detalii scrisoare</Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="min-h-11">
                        <Link href={`/scrisori/${data.slug || data.letterId}`} target="_blank">
                            Pagina publică
                        </Link>
                    </Button>
                </div>
            </div>

            <section className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Cine a finanțat-o</h3>
                {data.contributors.length === 0 ? (
                    <p className="text-sm text-slate-500">Nu există donații confirmate înregistrate.</p>
                ) : (
                    <ul className="space-y-1 text-sm text-slate-700">
                        {data.contributors.map((contributor, index) => (
                            <li key={`${contributor.name}-${contributor.amount}-${index}`} className="flex flex-wrap justify-between gap-2">
                                <span>{contributor.name}</span>
                                <span className="font-medium">
                                    {formatCurrency(contributor.amount)}
                                    {contributor.date ? ` · ${contributor.date}` : ""}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="rounded-lg border p-3 sm:p-4 space-y-3">
                <h3 className="font-semibold text-sm">Dovadă foto sau video</h3>
                {data.proofs.length > 0 ? (
                    <div className="space-y-3">
                        {data.proofs.map((proof) => (
                            <div key={proof.id} className="space-y-2">
                                <ProofPreview url={proof.url} type={proof.type} />
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <span>{proof.moderationStatus === "APPROVED" ? "Aprobată" : proof.moderationStatus === "PENDING" ? "În așteptare" : "Respinsă"}</span>
                                    {proof.moderationStatus === "PENDING" && (
                                        <Button
                                            size="sm"
                                            className="min-h-11"
                                            disabled={approvingId === proof.id}
                                            onClick={() => void onApprove(proof.id)}
                                        >
                                            {approvingId === proof.id ? "Se aprobă…" : "Aprobă dovada"}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-slate-500">Nicio dovadă încărcată încă.</p>
                )}
                {!data.proofApproved ? (
                    <div className="space-y-3">
                        {activeImages.length < MAX_PROOF_IMAGES ? (
                            <label className="block space-y-1">
                                <span className="text-xs font-medium">Poză</span>
                                <Input
                                    type="file"
                                    accept="image/*,.jpg,.jpeg,.png,.webp,.gif"
                                    disabled={uploading}
                                    className="min-h-11"
                                    onChange={(event) => {
                                        const file = event.target.files?.[0]
                                        event.target.value = ""
                                        if (file) void onUploadProof(file)
                                    }}
                                />
                            </label>
                        ) : (
                            <p className="text-sm text-slate-500">Ai încărcat numărul maxim de imagini.</p>
                        )}
                        {activeVideos.length < MAX_PROOF_VIDEOS ? (
                            <label className="block space-y-1">
                                <span className="text-xs font-medium">Video (opțional)</span>
                                <Input
                                    type="file"
                                    accept="video/*,.mp4,.webm,.mov,.m4v"
                                    disabled={uploading}
                                    className="min-h-11"
                                    onChange={(event) => {
                                        const file = event.target.files?.[0]
                                        event.target.value = ""
                                        if (file) void onUploadProof(file)
                                    }}
                                />
                            </label>
                        ) : null}
                        {uploadError ? <p role="alert" className="text-sm text-red-700">{uploadError}</p> : null}
                        <p className="text-xs text-slate-500">
                            Încarcă o poză sau un video. Maximum 3 imagini și un videoclip.
                            Dovada intră în moderare; nu se publică automat.
                        </p>
                    </div>
                ) : (
                    <p className="text-sm text-emerald-800">Dovada a fost aprobată, iar scrisoarea este închisă public.</p>
                )}
            </section>
        </article>
    )
}
