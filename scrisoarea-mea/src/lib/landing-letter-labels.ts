import { categoryLabel } from "@/lib/seo/categories"

export function giftCategory(letter: { category: string; wishList: string; items?: string | null }) {
    const plain = [letter.wishList, letter.items].filter(Boolean).join(" ").normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    const clothing = /\b(rochit|tricou|hanorac|haine|hainut|pantalon)\w*/.test(plain)
    if (clothing && /\b(papus|casut[ae]\s+de\s+papus)\w*/.test(plain)) return "Păpușă & Hăinuțe"
    if (clothing && /\b(casti|castile)\b/.test(plain)) return "Căști & Haine"
    if (/\b(ghiozdan|rechizit)\w*/.test(plain)) return "Ghiozdane & Rechizite"
    return letter.category === "ALTCEVA" ? "Dorință verificată" : categoryLabel(letter.category)
}

export function giftAction(name: string) {
    const clean = name.trim()
    if (!clean) return "Împlinește dorința"
    // Preserve the child's display name when the correct genitive isn't known.
    const genitive = new Map([["adela", "Adelei"], ["alex", "lui Alex"], ["delia", "Deliei"]])
    const inflected = genitive.get(clean.toLowerCase())
    return inflected ? `Împlinește dorința ${inflected}` : `Împlinește dorința: ${clean}`
}
