import { JsonLd } from "@/components/seo/json-ld"
import { FAQ_ITEMS } from "@/lib/constants"
import { generateFaqSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"

export const metadata = pageMetadata({
    title: "Întrebări frecvente despre donații și scrisori",
    description:
        "Răspunsuri clare: cum donezi, cum ajunge cadoul, cum se verifică cazurile, 3,5% și sponsorizare 20%. Visuri pe hârtie, visuripehartie.ro.",
    path: "/intrebari",
    keywords: ["FAQ donații", "formular 230", "cadou copil", "ONG verificat"],
})

const FAQ_INDEX = [
    {
        category: "Pentru Donatori",
        questions: [
            { q: "Pot deduce donația din impozit?", a: "Da, pentru companii (prin contract de sponsorizare) și parțial pentru persoane fizice dacă legislația permite redirecționarea." },
            { q: "Pot trimite produse folosite?", a: "În general nu, pentru a asigura demnitatea și calitatea, dar acceptăm electrocasnice funcționale verificate în cazuri speciale." },
            { q: "Pot dona anonim?", a: "Da. Bifează «Donează anonim». Nu publicăm numele tău. Emailul este opțional și îl folosim doar pentru chitanță." },
            { q: "Primesc confirmare pe email?", a: "Da, dacă lași o adresă de email. Fără email, Stripe îți poate trimite chitanța procesatorului, iar noi nu publicăm datele tale." }
        ]
    },
    {
        category: "Despre Siguranță",
        questions: [
            { q: "Cum garantați că e un caz real?", a: "Lucrăm doar cu instituții juridice (ONG-uri, Școli) pe care le audităm contractual. Nu acceptăm cazuri 'de pe stradă' neverificate." },
            { q: "Unde ajung banii?", a: "Într-un cont dedicat al Asociației pentru visuri și oportunități, de unde se fac plățile direct către furnizorii de produse (magazine)." }
        ]
    },
    {
        category: "Logistică",
        questions: [
            { q: "Cât durează livrarea?", a: "În medie 3-7 zile de la finanțarea completă, în funcție de stocul magazinelor." },
            { q: "Cine plătește transportul?", a: "Costul transportului este inclus în marja operațională sau acoperit de sponsori logistici." }
        ]
    }
]

export default function IntrebariPage() {
    return (
        <main className="min-h-screen bg-background px-4 py-6 md:py-12">
            <JsonLd data={generateFaqSchema([...FAQ_ITEMS, ...FAQ_INDEX.flatMap((cat) => cat.questions)])} />
            <div className="container mx-auto max-w-3xl prose prose-slate">
                <h1 className="mb-5 text-2xl font-bold md:mb-12 md:text-3xl">Index Întrebări Frecvente</h1>

                {FAQ_INDEX.map((cat, i) => (
                    <section key={i} className="mb-6 md:mb-12">
                        <h2 className="mb-3 border-b pb-2 text-xl font-bold text-slate-900 md:mb-6 md:text-2xl">{cat.category}</h2>
                        <div className="space-y-4 md:space-y-8">
                            {cat.questions.map((item, j) => (
                                <div key={j}>
                                    <h3 className="mb-1 mt-0 text-base font-bold text-slate-800 md:mb-2 md:text-lg">{item.q}</h3>
                                    <p className="text-slate-600 mb-0">{item.a}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}

                <section className="mt-8 rounded-lg bg-[var(--vph-sand)] p-4 text-center md:mt-12 md:p-6">
                    <p className="font-medium">Nu ai găsit răspunsul?</p>
                    <p><a href="/contact">Contactează echipa de suport.</a></p>
                </section>
            </div>
        </main>
    )
}
