"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { User, LogOut, LayoutDashboard } from "lucide-react"
import { logout, logoutAdmin } from "@/app/actions/auth-actions"
import { authClient } from "@/lib/auth-client"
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
  { href: "/transparenta", label: "Transparență" },
]

type Role = "ADMIN" | "PARTNER" | "DONOR" | "SPONSOR"

function isCurrentPage(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function HeaderNavClient({ role }: { role: Role | null }) {
  const pathname = usePathname()
  const { open: openOverlay } = useAuthOverlay()
  const accountLink = role === "ADMIN"
    ? { href: "/admin", label: "Panou administrare" }
    : role === "PARTNER"
      ? { href: "/partner", label: "Portal instituție" }
      : { href: "/profil", label: "Profilul meu" }

  async function handleLogout() {
    if (role === "PARTNER") {
      try {
        await authClient.signOut()
      } catch (error) {
        console.error("Partner signOut failed", error)
      }
      window.location.assign("/")
      return
    }
    if (role === "ADMIN") await logoutAdmin()
    else await logout()
  }

  return (
    <>
      <nav aria-label="Navigare principală" className="col-span-2 row-start-2 flex w-full flex-wrap items-center justify-center gap-x-1 border-t border-border text-xs font-medium text-muted-foreground sm:text-sm md:col-span-1 md:col-start-2 md:row-start-1 md:flex-nowrap md:border-t-0 md:gap-x-3">
        {NAV_LINKS.map(({ href, label }) => {
          const current = isCurrentPage(pathname, href)
          return (
            <Link key={href} href={href} aria-current={current ? "page" : undefined}
              className={cn("inline-flex min-h-11 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary hover:text-primary",
                current && "bg-secondary font-semibold text-primary")}>
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="col-start-2 row-start-1 flex items-center justify-self-end md:col-start-3">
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
      </div>
    </>
  )
}
