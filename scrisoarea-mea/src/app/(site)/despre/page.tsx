import prisma from "@/lib/prisma"
import { pageMetadata } from "@/lib/seo/metadata"
import { ContactForm } from "@/components/forms/contact-form"
import { Users2, Target, Heart, Scale } from "lucide-react"

export const metadata = pageMetadata({
    title: "Despre Asociația pentru visuri și oportunități",
    description:
        "Visuri pe hârtie este platforma tehnologică non-profit a Asociației pentru visuri și oportunități. Donații 100% către cadouri, fără intermediari opaci.",
    path: "/despre",
    keywords: ["asociație", "CUI 55406686", "ONG București"],
})

export default async function DesprePage() {
    const team = await prisma.teamMember.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    })

    return (
        <main className="min-h-screen bg-white">
            <section className="border-b bg-slate-50 px-4 py-6 md:py-20">
                <div className="container mx-auto max-w-4xl space-y-3 text-center md:space-y-6">
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-5xl">Despre Noi</h1>
                    <p className="mx-auto max-w-3xl text-sm text-slate-500 md:text-xl">
                        Visuri pe hartie este o platformă tehnologică non-profit care conectează direct dorințele copiilor din medii vulnerabile cu donatorii care le pot îndeplini, eliminând intermediarii și opacitatea.
                    </p>
                </div>
            </section>

            <section className="container mx-auto max-w-5xl px-4 py-6 md:py-20">
                <div className="mb-6 grid items-center gap-4 md:mb-24 md:grid-cols-2 md:gap-12">
                    <div className="space-y-3 md:space-y-6">
                        <h2 className="text-2xl font-bold md:text-3xl">Misiunea Noastră</h2>
                        <p className="text-slate-600 leading-relaxed">
                            Credem că filantropia modernă trebuie să fie transparentă, eficientă și demnă. Nu folosim imagini dramatice pentru a stârni mila. Ne concentrăm pe demnitatea beneficiarilor și pe bucuria simplă a unei dorințe îndeplinite.
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                            Scopul nostru este să digitalizăm procesul de ajutorare pentru centrele de plasament și asociațiile partenere, reducând birocrația și timpul de așteptare.
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-3 md:gap-4 md:p-8">
                        <div className="rounded-xl bg-white p-3 shadow-sm md:p-6">
                            <Target className="mb-2 h-6 w-6 text-blue-600 md:mb-3 md:h-8 md:w-8" />
                            <h3 className="font-bold">Eficiență</h3>
                            <p className="mt-1 text-xs text-slate-500">Fonduri direcționate 100%.</p>
                        </div>
                        <div className="rounded-xl bg-white p-3 shadow-sm md:p-6">
                            <Users2 className="mb-2 h-6 w-6 text-emerald-600 md:mb-3 md:h-8 md:w-8" />
                            <h3 className="font-bold">Comunitate</h3>
                            <p className="mt-1 text-xs text-slate-500">Conexiune umană, nu tranzacțională.</p>
                        </div>
                        <div className="rounded-xl bg-white p-3 shadow-sm md:p-6">
                            <Scale className="mb-2 h-6 w-6 text-purple-600 md:mb-3 md:h-8 md:w-8" />
                            <h3 className="font-bold">Etică</h3>
                            <p className="mt-1 text-xs text-slate-500">Respect pentru demnitatea copilului.</p>
                        </div>
                        <div className="rounded-xl bg-white p-3 shadow-sm md:p-6">
                            <Heart className="mb-2 h-6 w-6 text-red-600 md:mb-3 md:h-8 md:w-8" />
                            <h3 className="font-bold">Impact</h3>
                            <p className="mt-1 text-xs text-slate-500">Rezultate măsurabile imediat.</p>
                        </div>
                    </div>
                </div>

                <div className="mb-8 md:mb-24">
                    <h2 className="mb-4 text-center text-2xl font-bold md:mb-12 md:text-3xl">Echipa</h2>
                    <div className="grid gap-3 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
                        {team.map((m) => (
                            <div key={m.id} className="rounded-xl border bg-white p-4 text-center transition-shadow hover:shadow-md md:p-6">
                                {m.imageUrl ? (
                                    <img
                                        src={m.imageUrl}
                                        alt={m.name}
                                        className="w-20 h-20 rounded-full mx-auto mb-4 object-cover bg-slate-100"
                                    />
                                ) : (
                                    <div className="w-20 h-20 bg-slate-100 rounded-full mx-auto mb-4 flex items-center justify-center text-2xl font-bold text-slate-400">
                                        {m.name.charAt(0)}
                                    </div>
                                )}
                                <h3 className="font-bold text-lg">{m.name}</h3>
                                <p className="text-sm text-slate-500">{m.title}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section
                id="contact"
                className="scroll-mt-20 border-t bg-slate-50 px-4 py-8 md:py-20"
                aria-labelledby="contact-heading"
            >
                <div className="container mx-auto max-w-xl min-w-0">
                    <div className="mb-4 space-y-2 text-center md:mb-8 md:space-y-3">
                        <h2 id="contact-heading" className="text-2xl font-bold text-slate-900 md:text-3xl">
                            Contact
                        </h2>
                        <p className="text-slate-500 leading-relaxed">
                            Ai o întrebare, o propunere de parteneriat sau feedback? Scrie-ne și îți răspundem cât de curând putem.
                        </p>
                        <p className="text-sm text-slate-500">
                            Email:{" "}
                            <a
                                href="mailto:contact@visuripehartie.ro"
                                className="font-medium text-teal-700 hover:text-teal-800"
                            >
                                contact@visuripehartie.ro
                            </a>
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm min-w-0">
                        <ContactForm />
                    </div>
                </div>
            </section>
        </main>
    )
}
