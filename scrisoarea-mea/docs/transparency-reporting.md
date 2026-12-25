# Public donation reporting

- **Gifts:** positive RON donations originally linked to a letter, recorded as successful with a live Stripe Checkout reference. One gross payment per PaymentIntent (or Checkout session for a legacy record).
- **Other one-time donations:** successful payments without a letter reference; displayed separately. One-off payments that were later moved by the Fund are counted only at the original payment, not again as a transfer. Matching credits are not new Stripe receipts and do not enter these totals.
- **Monthly operating support:** subscription status is not evidence that a specific invoice was paid. No estimate or zero is published: the API returns null and awaiting_reconciliation. A future verified monthly ledger must reconcile Stripe invoices, refunds, and original charge amounts before publishing a numeric total. This preview does not call Stripe or alter donor profiles, financial allocation, or accounting records.
- **Gross versus net:** the site reports original recorded gross payments; it does not calculate Stripe fees, payout balances or unrecorded refunds. Do not equate this total with money delivered or with money net of fees.
- **Privacy:** ten recent rows on the public page, showing only date, coarse purpose and gross amount. The existing private admin ledger keeps its access check.
- **Public API compatibility:** total_raised_ron remains for consumers and now means confirmed gross gifts; donation_total_scope describes the meaning. The explicit gift_donations_gross_ron and monthly_operating_support_gross_ron fields are preferred.
