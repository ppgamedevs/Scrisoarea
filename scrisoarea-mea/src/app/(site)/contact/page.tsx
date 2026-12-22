"use client"

import { ContactForm } from "@/components/forms/contact-form"

export default function ContactPage() {
    return (
        <main className="min-h-screen bg-background px-4 py-6 md:py-20">
            <div className="container mx-auto max-w-xl min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-8">
                <div className="mb-4 space-y-1 text-center md:mb-8 md:space-y-2">
                    <h1 className="text-2xl font-bold md:text-3xl">Contact</h1>
                    <p className="text-slate-500">Suntem aici pentru întrebări, parteneriate sau feedback.</p>
                </div>

                <ContactForm />

                <div className="mt-4 space-y-1 border-t pt-4 text-center text-sm text-slate-500 md:mt-8 md:space-y-2 md:pt-8">
                    <p>
                        <strong>Email Direct:</strong> contact@visuripehartie.ro
                    </p>
                    <p>
                        <strong>Program:</strong> Luni - Vineri, 09:00 - 17:00
                    </p>
                </div>
            </div>
        </main>
    )
}
