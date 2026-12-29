export const SURPLUS_POLICY_VERSION = "surplus-v1-2026-12-25"
export const SURPLUS_CONSENT_ACTION = "DONATION_SURPLUS_CONSENT_V1"
export const SURPLUS_COST_ACTION = "LETTER_ACTUAL_GIFT_COST_V1"
export const SURPLUS_TRANSFER_TYPE = "surplus_after_verified_delivery"
export const SURPLUS_POLICY_TEXT = "Donația contribuie mai întâi la cadoul solicitat de copil. După achiziție și confirmarea livrării, orice sumă rămasă neutilizată, cu acordul tău, merge în Fondul pentru alte dorințe și este folosită exclusiv pentru alte nevoi verificate. Dacă dorința a fost îndeplinită extern sau nu mai poate fi realizată, donația neutilizată poate ajuta o altă dorință verificată."

export function acceptsMoneyDonation(letter: {
    status: string
    moderationStatus: string
    proofApproved: boolean
    externallyFulfilledAt?: Date | string | null
    institution?: { disabledAt?: Date | string | null }
}) {
    return letter.moderationStatus === "approved" &&
        ["ACTIV", "FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT"].includes(letter.status) &&
        !letter.proofApproved && !letter.externallyFulfilledAt &&
        !letter.institution?.disabledAt
}

/** All calculations are in integer bani. Money without specific surplus consent stays restricted. */
export function planSurplus(input: {
    confirmedCashBani: number
    consentedCashBani: number
    actualGiftCostBani: number
    alreadyTransferredBani: number
}) {
    const { confirmedCashBani, consentedCashBani, actualGiftCostBani, alreadyTransferredBani } = input
    if (![confirmedCashBani, consentedCashBani, actualGiftCostBani, alreadyTransferredBani].every(value => Number.isSafeInteger(value) && value >= 0) ||
        consentedCashBani > confirmedCashBani || alreadyTransferredBani > consentedCashBani) {
        throw new Error("Date financiare inconsistente.")
    }
    const totalAvailableSurplusBani = Math.min(consentedCashBani, Math.max(0, confirmedCashBani - actualGiftCostBani))
    if (alreadyTransferredBani > totalAvailableSurplusBani) throw new Error("Transferurile existente depășesc surplusul justificat.")
    return {
        transferableBani: totalAvailableSurplusBani - alreadyTransferredBani,
        restrictedRemainderBani: Math.max(0, confirmedCashBani - actualGiftCostBani - totalAvailableSurplusBani),
    }
}
