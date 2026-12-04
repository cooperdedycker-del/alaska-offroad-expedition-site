/**
 * Alaska Offroad Expedition — shared booking pricing rules.
 * Partner excursions use the exact customer price entered in addOnCatalog.js.
 * No automatic percentage markup is added to partner excursions.
 * All monetary calculations are performed in integer cents.
 * Server checkout must independently validate prices; never trust browser totals.
 */

// Retained for compatibility with other modules that import this constant.
export const PARTNER_MARKUP_RATE = 0;

// Expedition booking rules are unchanged by this update.
export const DEPOSIT_RATE = 0.25;

export function centsFromDollars(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(amount * 100);
}

// Keep the existing function name so all website components keep working.
// The exact price entered in the catalog is now the customer-facing price.
export function partnerMarkedUpUnitCents(providerUnitPriceDollars) {
  return centsFromDollars(providerUnitPriceDollars);
}

export function partnerExperienceTotalCents({ providerUnitPriceDollars, quantity }) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    throw new Error('Invalid experience quantity');
  }
  return centsFromDollars(providerUnitPriceDollars) * quantity;
}

export function extendedStayDiscountRate(expeditionDays) {
  if (!Number.isInteger(expeditionDays) || expeditionDays < 0) {
    throw new Error('Invalid expedition days');
  }
  return expeditionDays >= 7 ? 0.10 : expeditionDays >= 4 ? 0.05 : 0;
}

export function quotedBookingAmounts({ aoeExpeditionCents, expeditionDays, partnerExperienceCents = 0, otherCents = 0, fullPaymentRequired = false }) {
  for (const value of [aoeExpeditionCents, partnerExperienceCents, otherCents]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid booking subtotal');
  }
  const discountCents = Math.round(aoeExpeditionCents * extendedStayDiscountRate(expeditionDays));
  const totalCents = aoeExpeditionCents - discountCents + partnerExperienceCents + otherCents;
  if (totalCents <= 0 || !Number.isSafeInteger(totalCents)) throw new Error('Invalid booking total');
  const dueNowCents = fullPaymentRequired ? totalCents : Math.round(totalCents * DEPOSIT_RATE);
  return { discountCents, partnerExperienceCents, totalCents, dueNowCents, balanceDueCents: totalCents - dueNowCents };
}

/**
 * Owner reconciles verified partner cost/availability after deposit.
 * The customer-facing quote is a ceiling for the agreed itinerary.
 * A lower confirmed total lowers the remaining balance; if below paid deposit,
 * a manual refund/credit is required. No automatic extra charge occurs.
 */
export function reconcileBalance({ quotedTotalCents, confirmedTotalCents, depositPaidCents }) {
  for (const v of [quotedTotalCents, confirmedTotalCents, depositPaidCents]) {
    if (!Number.isSafeInteger(v) || v < 0) throw new Error('Invalid monetary amount');
  }
  const customerTotalCents = Math.min(quotedTotalCents, confirmedTotalCents);
  return {
    customerTotalCents,
    balanceDueCents: Math.max(0, customerTotalCents - depositPaidCents),
    manualRefundReviewCents: Math.max(0, depositPaidCents - customerTotalCents),
  };
}
