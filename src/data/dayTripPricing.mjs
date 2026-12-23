// AOE_KNIK_SEATS_995_495_V2
// AOE_KNIK_PASSENGER_495_V1
/** Standalone AOE day-trip rates only. Multi-day quotes use their existing rules. */
export const DAY_TRIP_DRIVER_RATES = Object.freeze({ summer: 1000, winter: 995 });
export const DAY_TRIP_PASSENGER_RATES = Object.freeze({ summer: 600, winter: 495 });
export const DAY_TRIP_TRANSFER_PER_FOUR = 350;
export const DAY_TRIP_PARTNER_MARKUP = 0.05;
export const DAY_TRIP_PARTNER_ROUNDING = 5;

export function dayTripSeatTotal({ season, guests, drivers }) {
  const driverRate = DAY_TRIP_DRIVER_RATES[season];
  const passengerRate = DAY_TRIP_PASSENGER_RATES[season];
  if (!Number.isInteger(guests) || !Number.isInteger(drivers) || guests < 1 || guests > 13 || drivers < 0 || drivers > 2 || drivers > guests || guests - drivers > 11 || driverRate === undefined) {
    throw new Error('Invalid day-trip driving and passenger selection');
  }
  return driverRate * drivers + passengerRate * (guests - drivers);
}

export function partnerDayTripTransport(guestCount) {
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 30) throw new Error('Invalid transfer guest count');
  return Math.ceil(guestCount / 4) * DAY_TRIP_TRANSFER_PER_FOUR;
}

/** Known per-vehicle occupancy. Unknown-capacity vehicles require a quote for groups. */
export function partnerVehicleCapacity(experience) {
  const id = String(experience?.id || '');
  if (/^hatcher-(?:winter-)?two-person-utv$/.test(id)) return 2;
  if (/^hatcher-(?:winter-five-person|group)-utv$/.test(id)) return 5;
  const explicit = Number(experience?.maxGuestsPerVehicle || experience?.capacityPerVehicle);
  return Number.isInteger(explicit) && explicit >= 1 && explicit <= 30 ? explicit : null;
}

/**
 * 5% existing partner markup, rounded UP to the next $5 per listed unit.
 * Only applies to STANDALONE DAY TRIPS. Multi-day pricing remains untouched.
 * A price with no published base or no known group capacity returns null so
 * customers can use the optional quote request rather than an underpriced cart.
 */
export function partnerDayTripPrice({ experience, guestCount, participants }) {
  const base = Number(experience?.publishedBasePrice);
  const unit = experience?.publishedPriceUnit;
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 30) return null;
  if (!Number.isFinite(base) || base <= 0 || !['perPerson', 'perVehicle', 'perCharter'].includes(unit)) return null;
  const people = Number(participants ?? guestCount);
  if (!Number.isInteger(people) || people < 1 || people > guestCount) return null;
  let quantity = 1;
  let label = '1 private charter · estimated';
  if (unit === 'perPerson') {
    quantity = people;
    label = `${people} participant(s) · estimated`;
  } else if (unit === 'perVehicle') {
    const capacity = partnerVehicleCapacity(experience);
    if (!capacity) return null;
    quantity = Math.ceil(people / capacity);
    const vehicleLabel = String(experience.priceUnitLabel || 'vehicle');
    label = `${quantity} ${vehicleLabel}${quantity === 1 ? '' : 's'} for ${people} participant(s) · estimated`;
  } else if (unit === 'perCharter' && people > 1 && !(Number(experience?.maxGuestsPerCharter) >= people)) {
    return null; // Never assume a charter seats everyone without a published capacity.
  }
  const roundedUnitPrice = Math.ceil((base * (1 + DAY_TRIP_PARTNER_MARKUP) - 1e-8) / DAY_TRIP_PARTNER_ROUNDING) * DAY_TRIP_PARTNER_ROUNDING;
  return { price: roundedUnitPrice * quantity, quantity, unitPrice: roundedUnitPrice, label, participants: people };
}
