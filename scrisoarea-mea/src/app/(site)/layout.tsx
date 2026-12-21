import { SiteHeader, SiteFooter } from "@/components/layout/site-chrome"
import { HomeReturn } from "@/components/layout/home-return"
import { CookieBanner } from "@/components/layout/cookie-banner"
import { AuthOverlayProvider } from "@/components/auth/auth-overlay-provider"

export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <AuthOverlayProvider>
            <div data-visuri-theme className="bg-background font-sans text-foreground">
                <SiteHeader />
                <HomeReturn />
                <div className="vph-page-content">{children}</div>
                <SiteFooter />
                <CookieBanner />
            </div>
        </AuthOverlayProvider>
    )
}

