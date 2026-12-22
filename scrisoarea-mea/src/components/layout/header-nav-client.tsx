"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { User, LogOut, LayoutDashboard, Menu, X } from "lucide-react"
import { logout, logoutAdmin } from "@/app/actions/auth-actions"
import { ACCOUNT_MENU_CHANGED } from "@/lib/account-menu-events"
import { useAuthOverlay } from "@/components/auth/auth-overlay-provider"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/scrisori", label: "Scrisori" },
  { href: "/cum-functioneaza", label: "Cum funcționează" },
  { href: "/impact", label: "Impact" },
  { href: "/transparenta", label: "Transparență" },
  { href: "/despre", label: "Despre" },
  { href: "/contact", label: "Contact" },
]

type Role = "ADMIN" | "PARTNER" | "DONOR" | "SPONSOR"

function isCurrentPage(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function HeaderNavClient() {
  const pathname = usePathname()
  const { open: openOverlay } = useAuthOverlay()
  const [role, setRole] = useState<Role | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const previousPath = useRef(pathname)
  useEffect(() => {
    const previous = previousPath.current
    previousPath.current = pathname
    setMenuOpen(false)
    // Auth pages may redirect without remounting this shared header.
    if (previous !== pathname && /^(?:\/login|\/register|\/verify-email|\/profil)(?:\/|$)/.test(previous)) {
      window.dispatchEvent(new Event(ACCOUNT_MENU_CHANGED))
    }
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    let flight: AbortController | undefined
    function refreshRole() {
      flight?.abort()
      const request = new AbortController()
      flight = request
      void fetch("/api/account-menu", { cache: "no-store", credentials: "same-origin", signal: request.signal })
        .then(async (response) => {
          if (!response.ok) return
          const payload: { role?: unknown } = await response.json()
          if (!request.signal.aborted) {
            const nextRole = payload.role
            setRole(nextRole === "ADMIN" || nextRole === "PARTNER" || nextRole === "DONOR" || nextRole === "SPONSOR" ? nextRole : null)
          }
        })
        .catch(() => { /* Keep the normal signed-out entry when the request fails. */ })
    }
    refreshRole()
    window.addEventListener("focus", refreshRole)
    window.addEventListener(ACCOUNT_MENU_CHANGED, refreshRole)
    return () => {
      flight?.abort()
      window.removeEventListener("focus", refreshRole)
      window.removeEventListener(ACCOUNT_MENU_CHANGED, refreshRole)
    }
  }, [])
  const accountLink = role === "ADMIN"
    ? { href: "/admin", label: "Panou administrare" }
    : role === "PARTNER"
      ? { href: "/partner", label: "Portal instituție" }
      : { href: "/profil", label: "Profilul meu" }

  async function handleLogout() {
    if (role === "PARTNER") {
      try {
        const { authClient } = await import("@/lib/auth-client")
        await authClient.signOut()
      } catch (error) {
        console.error("Partner signOut failed", error)
      }
      window.location.assign("/")
      return
    }
    try {
      if (role === "ADMIN") await logoutAdmin()
      else await logout()
    } finally {
      window.dispatchEvent(new Event(ACCOUNT_MENU_CHANGED))
    }
  }

  const navLinks = NAV_LINKS.map(({ href, label }) => {
    const current = isCurrentPage(pathname, href)
    return (
      <Link key={href} href={href} aria-current={current ? "page" : undefined}
        className={cn("inline-flex min-h-11 min-w-0 items-center justify-center rounded-lg px-1 text-center leading-tight transition-colors hover:bg-secondary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary sm:px-2 lg:whitespace-nowrap",
          current && "bg-secondary font-semibold text-primary")}>
        {label}
      </Link>
    )
  })

  return (
    <>
      <nav aria-label="Navigare principală" className="hidden md:col-span-1 md:col-start-2 md:row-start-1 md:grid md:w-auto md:grid-cols-3 md:items-center md:gap-x-1 md:text-sm md:font-medium md:text-muted-foreground lg:flex lg:justify-center lg:gap-x-2">
        {navLinks}
      </nav>

      <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end md:col-start-3">
        {role ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost"
                className="min-h-11 gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                <User className="size-4 shrink-0" aria-hidden="true" />
                Contul meu
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={7} collisionPadding={12} className="w-52">
              <DropdownMenuLabel>Contul meu</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="min-h-11">
                <Link href={accountLink.href}>
                  {role === "ADMIN" || role === "PARTNER"
                    ? <LayoutDashboard className="size-4" aria-hidden="true" />
                    : <User className="size-4" aria-hidden="true" />}
                  {accountLink.label}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 cursor-pointer text-red-600 focus:text-red-600" onSelect={handleLogout}>
                <LogOut className="size-4" aria-hidden="true" />
                Ieșire din cont
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button type="button" variant="outline" className="min-h-11 shrink-0 rounded-full border-[var(--vph-control)] bg-card px-4 font-semibold text-foreground hover:bg-secondary hover:text-foreground" onClick={() => openOverlay("donor")}>
            Cont
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className="size-11 shrink-0 rounded-full border-[var(--vph-control)] bg-card p-0 md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-site-menu"
          aria-label={menuOpen ? "Închide meniul" : "Deschide meniul"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button type="button" aria-label="Închide meniul" className="absolute inset-0 bg-[var(--vph-ink)]/40" onClick={() => setMenuOpen(false)} />
          <nav id="mobile-site-menu" aria-label="Meniu mobil" className="absolute inset-x-0 top-[var(--mobile-header-h)] border-b border-border bg-card px-4 py-3 shadow-lg">
            <div className="grid gap-1">
              {NAV_LINKS.map(({ href, label }) => {
                const current = isCurrentPage(pathname, href)
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={cn("flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-foreground hover:bg-secondary", current && "bg-secondary text-primary")}
                    onClick={() => setMenuOpen(false)}
                  >
                    {label}
                  </Link>
                )
              })}
            </div>
          </nav>
        </div>
      ) : null}
    </>
  )
}
