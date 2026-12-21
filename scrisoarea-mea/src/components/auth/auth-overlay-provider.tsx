"use client"

import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
const AdminLoginOverlay = lazy(() => import("@/components/auth/admin-login-overlay").then(m => ({ default: m.AdminLoginOverlay })))
const DonorLoginOverlay = lazy(() => import("@/components/auth/donor-login-overlay").then(m => ({ default: m.DonorLoginOverlay })))
const PartnerPortalOverlay = lazy(() => import("@/components/partner/partner-portal-overlay").then(m => ({ default: m.PartnerPortalOverlay })))

export type AuthOverlay = "donor" | "partner" | "admin"

const AuthOverlayContext = createContext<{ open: (kind: AuthOverlay) => void } | null>(null)

export function useAuthOverlay() {
    const value = useContext(AuthOverlayContext)
    if (!value) throw new Error("useAuthOverlay must be used inside AuthOverlayProvider")
    return value
}

export function AuthOverlayProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const [state, setState] = useState<{ path: string; overlay: AuthOverlay | null }>({ path: pathname, overlay: null })
    if (state.path !== pathname) {
        setState({ path: pathname, overlay: null })
    }
    const overlay = state.path === pathname ? state.overlay : null
    const open = useCallback((kind: AuthOverlay) => setState({ path: pathname, overlay: kind }), [pathname])
    const close = useCallback(() => setState(previous => ({ ...previous, overlay: null })), [])

    useEffect(() => {
        if (!overlay) return
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => {
            document.body.style.overflow = previousOverflow
        }
    }, [overlay])

    return (
        <AuthOverlayContext.Provider value={{ open }}>
            {children}
            {overlay ? (
                <Suspense fallback={
                    <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/45 p-4">
                        <div className="rounded-2xl bg-card p-5 text-foreground shadow-lg">
                            <p role="status">Se deschide contul…</p>
                            <button type="button" className="mt-2 min-h-11 text-sm underline" onClick={close}>Închide</button>
                        </div>
                    </div>
                }>
                    {overlay === "partner" && <PartnerPortalOverlay open onClose={close} onOpenDonor={() => open("donor")} />}
                    {overlay === "donor" && <DonorLoginOverlay open onClose={close} onOpenPartner={() => open("partner")} />}
                    {overlay === "admin" && <AdminLoginOverlay open onClose={close} />}
                </Suspense>
            ) : null}
        </AuthOverlayContext.Provider>
    )
}
