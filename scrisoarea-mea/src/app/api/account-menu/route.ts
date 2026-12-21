import { getSession } from "@/lib/auth"

export const dynamic = "force-dynamic"

export async function GET() {
    const session = await getSession()
    return Response.json({ role: session?.role ?? null }, {
        headers: { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" },
    })
}
