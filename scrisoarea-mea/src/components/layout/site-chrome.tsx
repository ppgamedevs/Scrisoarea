import Link from "next/link"
import Image from "next/image"
import { HeaderNavClient } from "@/components/layout/header-nav-client"
import { HeaderShell } from "@/components/layout/header-shell"
import { LegalLink } from "@/components/legal/legal-dialog"

const LOGO_SRC = "/brand/visuri-pe-hartie-logo.webp"
const LOGO_WIDTH = 2050
const LOGO_HEIGHT = 695

export function SiteHeader() {
    return (
        <HeaderShell>
            <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
                <defs>
                    <filter id="vph-logo-tone" colorInterpolationFilters="sRGB">
                        <feColorMatrix type="matrix" values="0 1 0 0 0  0 1 0 0 0  0 1 0 0 0  0 0 0 1 0" />
                        <feComponentTransfer>
                            <feFuncR type="table" tableValues=".10 .13 .31 .46 .54 .70 .86 1" />
                            <feFuncG type="table" tableValues=".10 .13 .15 .19 .25 .44 .70 .99" />
                            <feFuncB type="table" tableValues=".10 .13 .13 .14 .16 .32 .57 .97" />
                        </feComponentTransfer>
                    </filter>
                </defs>
            </svg>
            <div className="mx-auto grid min-h-14 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-4 sm:px-8 md:min-h-16 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12">
                <Link
                    href="/"
                    aria-label="Visuri pe hartie – Acasă"
                    className="col-start-1 row-start-1 flex min-h-14 min-w-0 items-center justify-self-start md:min-h-16"
                >
                    <Image
                        src={LOGO_SRC}
                        alt="Visuri pe hartie"
                        width={LOGO_WIDTH}
                        height={LOGO_HEIGHT}
                        preload
                        sizes="(max-width: 640px) 165px, 180px"
                        className="vph-brand-logo h-auto w-full max-w-[min(52vw,165px)] object-contain xl:max-w-[180px]"
                    />
                </Link>

                <HeaderNavClient />
            </div>
        </HeaderShell>
    )
}

export function SiteFooter() {
    return (
        <footer className="bg-[var(--vph-sand)] border-t pt-8 pb-8 text-slate-600 text-sm md:pt-16 md:pb-12">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-9 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12 mb-10">
                <div className="space-y-4">
                    <Link href="/" aria-label="Visuri pe hartie – Acasă" className="inline-block">
                        <Image
                            src={LOGO_SRC}
                            alt="Visuri pe hartie"
                            width={LOGO_WIDTH}
                            height={LOGO_HEIGHT}
                            sizes="(min-width: 768px) 165px, 142px"
                            className="vph-brand-logo h-12 md:h-14 w-auto object-contain"
                        />
                    </Link>
                    <p className="leading-relaxed text-slate-500">
                        Dorințe verificate, cadouri și dovezi de livrare. Contribuțiile lunare pentru funcționarea asociației sunt separate de donațiile pentru scrisori.
                    </p>
                    <div className="text-xs text-slate-400 space-y-1 mt-4">
                        <p><strong>Asociația pentru visuri și oportunități</strong></p>
                        <p>CUI: {process.env.NEXT_PUBLIC_ASSOCIATION_CUI || "55406686"}</p>
                        <p>București, România</p>
                        <p>
                            <a href="mailto:contact@visuripehartie.ro" className="hover:text-teal-700">
                                contact@visuripehartie.ro
                            </a>
                        </p>
                    </div>
                </div>

                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Navigare</h4>
                    <ul className="space-y-3">
                        <li><Link href="/cum-functioneaza" className="hover:text-teal-600 transition-colors inline-block py-2">Cum funcționează</Link></li>
                        <li><Link href="/scrisori" className="hover:text-teal-600 transition-colors inline-block py-2">Toate Scrisorile</Link></li>
                        <li><Link href="/directioneaza-35" className="text-[var(--brand)] font-semibold hover:underline inline-block py-2">Redirecționează 3.5%</Link></li>
                        <li><Link href="/directioneaza-20" className="text-[var(--brand)] font-semibold hover:underline inline-block py-2">Sponsorizare companii</Link></li>
                        <li><Link href="/impact" className="hover:text-teal-600 transition-colors inline-block py-2">Impact</Link></li>
                        <li><Link href="/transparenta#fondul-pentru-alte-dorinte" className="hover:text-teal-600 transition-colors inline-block py-2">Fondul pentru alte dorințe</Link></li>
                        <li><Link href="/transparenta" className="hover:text-teal-600 transition-colors inline-block py-2">Rapoarte Financiare</Link></li>
                        <li><Link href="/despre" className="hover:text-primary transition-colors inline-block py-2">Despre</Link></li>
                        <li><Link href="/contact" className="hover:text-primary transition-colors inline-block py-2">Contact</Link></li>
                        <li><Link href="/partner" className="hover:text-primary transition-colors inline-block py-2">Portal instituții</Link></li>
                    </ul>
                </div>

                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Resurse & Siguranță</h4>
                    <ul className="space-y-3">
                        <li><Link href="/fapte" className="hover:text-teal-600 transition-colors inline-block py-2">Fapte și Cifre</Link></li>
                        <li><Link href="/siguranta" className="hover:text-teal-600 transition-colors inline-block py-2">Siguranță și GDPR</Link></li>
                        <li><Link href="/procese" className="hover:text-teal-600 transition-colors inline-block py-2">Procese Operaționale</Link></li>
                        <li><Link href="/intrebari" className="hover:text-teal-600 transition-colors inline-block py-2">Întrebări Frecvente</Link></li>
                        <li><Link href="/scrisori/categorie/educatie" className="hover:text-teal-600 transition-colors inline-block py-2">Educație</Link></li>
                        <li><Link href="/scrisori/categorie/jucarii" className="hover:text-teal-600 transition-colors inline-block py-2">Jucării</Link></li>
                    </ul>
                </div>

                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Legal</h4>
                    <ul className="space-y-3">
                        <li><LegalLink doc="termeni" className="hover:text-teal-600 transition-colors inline-block py-2 text-left">Termeni și Condiții</LegalLink></li>
                        <li><LegalLink doc="confidentialitate" className="hover:text-teal-600 transition-colors inline-block py-2 text-left">Politica de Confidențialitate</LegalLink></li>
                        <li><LegalLink doc="cookies" className="hover:text-teal-600 transition-colors inline-block py-2 text-left">Politica Cookies</LegalLink></li>
                    </ul>
                </div>
            </div>

            <div className="mx-auto max-w-7xl border-t px-5 pt-8 text-xs text-muted-foreground sm:px-8 lg:px-12">
                <div className="flex flex-col gap-2">
                    <p>&copy; {new Date().getFullYear()} Asociația pentru visuri și oportunități. Cod Open Source.</p>
                    <div className="flex items-center gap-3 mt-2">
                        <span className="text-slate-500">Plăți securizate prin</span>
                        <span className="font-bold text-slate-500">Stripe</span>
                    </div>
                </div>
            </div>
        </footer>
    )
}
