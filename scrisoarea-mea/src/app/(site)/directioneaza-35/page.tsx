import { getForm230FiscalYear } from "@/lib/pdf/form230"
import Form230 from "@/components/forms/form-230"
import { pageMetadata } from "@/lib/seo/metadata"

export const metadata = pageMetadata({
    title: "Redirecționează 3,5% din impozit — formular 230",
    description:
        "Completează formularul 230 și redirecționează 3,5% din impozitul pe venit către Asociația pentru visuri și oportunități. Gratuit, în România.",
    path: "/directioneaza-35",
    keywords: ["formular 230", "redirecționare 3.5%", "impozit venit", "ANA F"],
})
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function Directioneaza35Page() {
    return (
        <main className="min-h-screen bg-slate-50">
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-900 py-8 text-white md:py-20">
                <div className="container mx-auto px-4 relative z-10 text-center">
                    <div className="absolute top-0 left-4 pt-8 md:pt-12 hidden md:block">
                        <Link href="/" className="inline-flex items-center text-indigo-300 hover:text-white transition-colors">
                            <ArrowLeft className="w-4 h-4 mr-2" /> Înapoi acasă
                        </Link>
                    </div>

                    <h1 className="mt-2 text-2xl font-bold tracking-tight md:mt-0 md:mb-6 md:text-5xl">
                        Redirecționează 3,5% din impozit.<br />
                        Gratuit. Simplu. De impact.
                    </h1>
                    <p className="mx-auto mb-4 max-w-2xl text-sm text-indigo-100 md:mb-8 md:text-xl">
                        Nu te costă nimic să ajuți. Completează formularul online în 2 minute, iar noi ne ocupăm de depunere.
                        Banii tăi vor ajunge la copiii care au nevoie de sprijin.
                    </p>
                    <div className="flex flex-wrap justify-center gap-3 text-xs font-semibold uppercase tracking-wider text-indigo-200 md:gap-8 md:text-sm">
                        <span>⏳ Durează 2 minute</span>
                        <span>🔒 Date Securizate</span>
                        <span>📄 100% Online</span>
                    </div>
                </div>
            </section>

            <section className="container relative z-20 mx-auto mb-8 px-4 -mt-6 md:-mt-10 md:mb-20">
                <div className="max-w-4xl mx-auto">
                    <Form230 fiscalYear={getForm230FiscalYear()} />
                </div>
            </section>

            <section className="border-t border-slate-100 bg-white py-8 md:py-16">
                <div className="container mx-auto px-4 text-center max-w-2xl">
                    <h2 className="text-2xl font-bold text-slate-900 mb-4">Cum funcționează?</h2>
                    <div className="mt-6 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-8">
                        <div>
                            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">1</div>
                            <h3 className="font-semibold mb-2">Completezi</h3>
                            <p className="text-slate-500 text-sm">Introduci datele tale și semnezi direct pe ecran.</p>
                        </div>
                        <div>
                            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">2</div>
                            <h3 className="font-semibold mb-2">Generăm PDF</h3>
                            <p className="text-slate-500 text-sm">Platforma verifică datele și generează copia PDF pentru verificare.</p>
                        </div>
                        <div>
                            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">3</div>
                            <h3 className="font-semibold mb-2">Depunem Noi</h3>
                            <p className="text-slate-500 text-sm">Noi centralizăm și depunem formularele la ANAF.</p>
                        </div>
                    </div>
                </div>
            </section>
        </main>
    )
}


