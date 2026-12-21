import { JsonLd } from "@/components/seo/json-ld"
import { generateHowToSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"

export const metadata = pageMetadata({
    title: "Cum funcționează donațiile verificate",
    description:
        "Patru pași: instituția încarcă scrisoarea, o verificăm, donezi, apoi vezi dovada predării. Fără comision din cadou. visuripehartie.ro",
    path: "/cum-functioneaza",
    keywords: ["cum donez", "transparență ONG", "dovadă livrare"],
})

export default function CumFunctioneazaPage() {
    return (
        <main className="min-h-screen bg-neutral-50 py-6 md:py-20">
            <JsonLd data={generateHowToSchema()} />
            <div className="container mx-auto max-w-4xl px-4 md:px-6">
                <div className="mb-6 space-y-2 text-center md:mb-16 md:space-y-4">
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-900 md:text-4xl">Un proces simplu, verificabil</h1>
                    <p className="text-sm text-neutral-500 md:text-xl">
                        Transparența este fundația pe care construim. Iată cum funcționează Visuri pe hartie.
                    </p>
                </div>

                <div className="space-y-4 md:space-y-12">
                    <div className="flex items-start gap-3 md:gap-6">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-600 md:h-12 md:w-12 md:text-xl">1</div>
                        <div className="space-y-1 md:space-y-2">
                            <h3 className="text-base font-bold md:text-xl">Instituția încarcă scrisoarea</h3>
                            <p className="text-sm text-neutral-600 md:text-base">Partenerii noștri (asociații, centre de zi, școli speciale) identifică nevoile copiilor și încarcă scrisorile în platformă, împreună cu lista de obiecte necesare.</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 md:gap-6">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-600 md:h-12 md:w-12 md:text-xl">2</div>
                        <div className="space-y-1 md:space-y-2">
                            <h3 className="text-base font-bold md:text-xl">Verificăm partenerul</h3>
                            <p className="text-sm text-neutral-600 md:text-base">Nu acceptăm publicarea scrisorilor până nu validăm juridic instituția parteneră și nu verificăm autenticitatea cazurilor printr-un proces de moderare intern.</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 md:gap-6">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-600 md:h-12 md:w-12 md:text-xl">3</div>
                        <div className="space-y-1 md:space-y-2">
                            <h3 className="text-base font-bold md:text-xl">Comunitatea contribuie</h3>
                            <p className="text-sm text-neutral-600 md:text-base">Donatorii pot alege să finanțeze parțial, total, sau să trimită pachetul direct (pentru anumite cazuri). Sumele sunt 100% direcționate către achiziția bunurilor.</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 md:gap-6">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-600 md:h-12 md:w-12 md:text-xl">4</div>
                        <div className="space-y-1 md:space-y-2">
                            <h3 className="text-base font-bold md:text-xl">Instituția confirmă livrarea</h3>
                            <p className="text-sm text-neutral-600 md:text-base">Odată bunurile recepționate, instituția parteneră are obligația de a filma sau fotografia momentul predării cadoului.</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 md:gap-6">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-600 md:h-12 md:w-12 md:text-xl">5</div>
                        <div className="space-y-1 md:space-y-2">
                            <h3 className="text-base font-bold md:text-xl">Publicăm dovada</h3>
                            <p className="text-sm text-neutral-600 md:text-base">După anonimizare și moderare (pentru protecția identității), dovada video/foto apare în pagina Impact, închizând ciclul de încredere.</p>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    )
}
