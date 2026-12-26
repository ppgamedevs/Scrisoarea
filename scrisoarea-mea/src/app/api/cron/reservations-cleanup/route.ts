import { NextResponse } from 'next/server'
import prisma from "@/lib/prisma"
import { processProofNotices } from "@/lib/proof-notifications"
import { log } from "@/lib/logger"

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET
    if (secret && request.headers.get('Authorization') !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const result = await prisma.reservation.updateMany({
        where: {
            status: 'PENDING',
            expiresAt: { lt: new Date() }
        },
        data: { status: 'EXPIRED' }
    })

    if (result.count > 0) {
        log(`Cron: Cleaned ${result.count} expired reservations.`, 'INFO')
    }

    const proofNotices = secret && process.env.VERCEL_ENV === "production"
        ? await processProofNotices().catch(() => ({ sent: 0, pending: 0, review: 0, error: true })) : null
    return NextResponse.json({ proofNotices, processed: result.count })
}
