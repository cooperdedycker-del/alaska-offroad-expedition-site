import ExperienceDetailsModal from "../components/ExperienceDetailsModal";
import SummerAddOnExplorer from "../components/SummerAddOnExplorer";
import WinterAddOnExplorer from "../components/WinterAddOnExplorer";
import TripQuoteModal from "../components/TripQuoteModal";
import { photographyAddOns } from "../data/addOnCatalog.js";
import { useState, useEffect, useRef } from "react";
import { partnerExperienceTotalCents, extendedStayDiscountRate } from "../data/bookingPricing.mjs";
import { dayTripSeatTotal, partnerDayTripPrice, partnerDayTripTransport, DAY_TRIP_DRIVER_RATES, DAY_TRIP_PASSENGER_RATES } from "../data/dayTripPricing.mjs";
import { expeditionPackages } from "../data/packages.js";
import { useSearchParams } from "react-router-dom";
import { getVacationPackageById } from "../data/packages";
import {
  experiences,
  BOOKING_RATES,
  SEASONAL_RATES,
  getOperatingSeason,
  getPartnerPriceInfo,
} from "../data/experiences";

/* =====================================================
   DATE HELPERS
===================================================== */

function parseDate(value) {
  if (!value) return null;

  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) return null;

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function formatDate(value) {
  const date = parseDate(value);

  if (!date) return "";

  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}


// Two-year booking horizon. The API checks the same rolling window.
const BOOKING_MONTHS_AHEAD = 24;
const KNIK_DAY_TRIP_MONTHS = [11, 12, 1, 2]; // Knik season; summer day trips use the June–September expedition season.
// Standalone partner excursions can be offered in months outside the AOE Knik/summer window.
// Individual excursions remain date-filtered by their actual published seasons.
const DAY_TRIP_MONTHS = Array.from({length:12},(_,i)=>i+1);
const SUMMER_OFFROAD_DAY_ID = "aoe-summer-guided-day-trip";
const SUMMER_OFFROAD_DAY = {
  id: SUMMER_OFFROAD_DAY_ID,
  name: "Guided Summer Off-Road Day Trip",
  operator: "AOE",
  image: "/images/guidedday1.png",
  category: "offroad",
};
const MONTH_NAMES = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2024, i, 1)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })
);

function dateMonthsAhead(dateString, months) {
  const date = parseDate(dateString);
  if (!date) return dateString;
  const desiredYear = date.getUTCFullYear();
  const desiredMonth = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(desiredYear, desiredMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(desiredYear, desiredMonth, Math.min(date.getUTCDate(), lastDay)))
    .toISOString().slice(0, 10);
}

// Google Calendar dates are only selectable when their availability has been checked.
// Year comes first, then month, so visitors can jump directly to a future year.
function AvailabilityDatePicker({ label, value, minDate, blockedDates, loading, error, onSelect, today, allowedMonths }) {
  const earliest = minDate && minDate > today ? minDate : today;
  const maxDate = dateMonthsAhead(today, BOOKING_MONTHS_AHEAD);
  const [month, setMonth] = useState((value || earliest).slice(0, 7));
  useEffect(() => {
    if (value) setMonth(value.slice(0, 7));
  }, [value]);
  useEffect(() => {
    if (!value && minDate) setMonth(minDate.slice(0, 7));
  }, [minDate, value]);
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const offset = first.getUTCDay();
  const firstMonth = earliest.slice(0, 7);
  const lastMonth = maxDate.slice(0, 7);
  const hasMonth = (yearNumber, monthNumberToCheck) => {
    const key = `${yearNumber}-${String(monthNumberToCheck).padStart(2, "0")}`;
    return key >= firstMonth && key <= lastMonth; // Browsing all months is independent from seasonal booking eligibility.
  };
  const jumpToYear = (selectedYear) => {
    const validMonth = Array.from({ length: 12 }, (_, i) => i + 1)
      .filter(m => hasMonth(selectedYear, m));
    if (!validMonth.length) return;
    const nextMonth = validMonth.includes(monthNumber) ? monthNumber : validMonth[0];
    setMonth(`${selectedYear}-${String(nextMonth).padStart(2, "0")}`);
  };
  // Show consecutive months instead of skipping months without tour inventory.
  // Every month is visible; only dates outside the booking horizon or an
  // individual tour's season are disabled for selection.
  const adjacentMonth = (delta) =>
    new Date(Date.UTC(year, monthNumber - 1 + delta, 1)).toISOString().slice(0, 7);
  const canMove = (delta) => {
    const next = adjacentMonth(delta);
    return next >= firstMonth && next <= lastMonth;
  };
  const changeMonth = (delta) => {
    if (canMove(delta)) setMonth(adjacentMonth(delta));
  };
  return (
    <div className="min-w-0">
      <div className="mb-3 font-semibold">{label}</div>
      <div className="rounded-xl border border-white/20 bg-neutral-800 p-3 sm:p-4">
        <div className="mb-3 grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-neutral-300">
            1. Select Year
            <select aria-label={`Year for ${label}`} value={year} onChange={event => jumpToYear(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-orange-400/50 bg-neutral-900 px-3 py-3 text-base font-bold text-white">
              {Array.from({ length: Number(lastMonth.slice(0, 4)) - Number(firstMonth.slice(0, 4)) + 1 }, (_, i) => Number(firstMonth.slice(0, 4)) + i)
                .filter(y => Array.from({ length: 12 }, (_, i) => hasMonth(y, i + 1)).some(Boolean))
                .map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-neutral-300">
            2. Select Month
            <select aria-label={`Month for ${label}`} value={monthNumber} onChange={event => setMonth(`${year}-${String(event.target.value).padStart(2, "0")}`)}
              className="mt-1 w-full rounded-lg border border-white/20 bg-neutral-900 px-3 py-3 text-base font-semibold text-white">
              {MONTH_NAMES.map((name, i) => <option key={name} value={i + 1} disabled={!hasMonth(year, i + 1)}>{name}</option>)}
            </select>
          </label>
        </div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" aria-label={`Previous month for ${label}`} onClick={() => changeMonth(-1)} disabled={!canMove(-1)} className="rounded-lg border border-white/20 px-3 py-2 font-bold disabled:opacity-30">‹</button>
          <strong className="text-sm sm:text-base">{MONTH_NAMES[monthNumber - 1]} {year}</strong>
          <button type="button" aria-label={`Next month for ${label}`} onClick={() => changeMonth(1)} disabled={!canMove(1)} className="rounded-lg border border-white/20 px-3 py-2 font-bold disabled:opacity-30">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-neutral-400">{["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => <span key={d}>{d}</span>)}</div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, "0")}`;
            const booked = blockedDates.has(date);
            const offSeason = Boolean(allowedMonths && !allowedMonths.includes(monthNumber));
            const disabled = loading || Boolean(error) || date < earliest || date > maxDate || booked || offSeason;
            return <button key={date} type="button" aria-label={`${date}${booked ? " unavailable" : ""}`} title={booked ? "Unavailable on Google Calendar" : offSeason ? "Outside tour season" : date}
              disabled={disabled} onClick={() => onSelect(date)}
              className={`aspect-square rounded-md text-xs sm:text-sm transition ${value === date ? "bg-orange-500 font-extrabold text-white" : booked ? "bg-red-950/60 text-red-300 line-through" : disabled ? "text-neutral-600" : "bg-neutral-700 text-white hover:bg-orange-500/50"}`}>{i + 1}</button>;
          })}
        </div>
        <div className="mt-3 text-xs text-neutral-400">{value ? `Selected: ${formatDate(value)}` : "Select an available date"} · Book up to two years ahead. <span className="text-red-300">Crossed-out dates are booked.</span></div>
        {loading && <p className="mt-2 text-xs text-amber-300">Checking Google Calendar availability…</p>}
        {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
      </div>
    </div>
  );
}

function rangeIncludesBlockedDay(start, end, blockedDates) {
  if (!start || !end) return false;
  const cursor = parseDate(start);
  const last = parseDate(end);
  if (!cursor || !last) return true;
  while (cursor <= last) {
    if (blockedDates.has(cursor.toISOString().slice(0,10))) return true;
    cursor.setUTCDate(cursor.getUTCDate()+1);
  }
  return false;
}

function getTodayLocal() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/* =====================================================
   PACKAGE SEASON FILTER
===================================================== */

function packageAvailableForDates(pkg, arrival, departure) {
  const start = parseDate(arrival);
  const end = parseDate(departure);

  if (!start || !end || end <= start) return false;

  const months = Array.isArray(pkg.availableMonths)
    ? pkg.availableMonths.map(Number)
    : [];

  const hasMonthRules = months.length > 0;

  const hasDateRules =
    typeof pkg.seasonStart === "string" &&
    typeof pkg.seasonEnd === "string";

  // No seasonal restriction defined.
  if (!hasMonthRules && !hasDateRules) {
    return true;
  }

  // Check the selected vacation dates.
  // Departure is treated as a checkout/travel day.
  // Cap the search to one year.
  for (
    let day = new Date(start), checked = 0;
    day < end && checked < 366;
    day = addDays(day, 1), checked++
  ) {
    const month = day.getUTCMonth() + 1;

    if (hasMonthRules && !months.includes(month)) {
      continue;
    }

    if (hasDateRules) {
      const monthDay =
        `${String(month).padStart(2, "0")}-` +
        `${String(day.getUTCDate()).padStart(2, "0")}`;

      const seasonStart = pkg.seasonStart;
      const seasonEnd = pkg.seasonEnd;

      let withinSeason;

      if (seasonStart <= seasonEnd) {
        withinSeason =
          monthDay >= seasonStart &&
          monthDay <= seasonEnd;
      } else {
        // Handles winter seasons crossing New Year's Day.
        withinSeason =
          monthDay >= seasonStart ||
          monthDay <= seasonEnd;
      }

      if (!withinSeason) {
        continue;
      }
    }

    return true;
  }

  return false;
}

// Partner availability: public operating-window estimate, not confirmed inventory.
function experienceAvailableDuringTrip(ex, start, finish) {
  if (!start || !finish || finish < start) return false;
  const begin = parseDate(start), end = parseDate(finish);
  if (!begin || !end) return false;
  const months = Array.isArray(ex.availableMonths) ? ex.availableMonths.map(Number) : [];
  for (let d = new Date(begin); d <= end; d = addDays(d, 1)) {
    const mm = d.getUTCMonth() + 1;
    if (months.length ? !months.includes(mm) : ex.season === "summer" ? ![6,7,8,9].includes(mm) : ex.season === "winter" ? ![10,11,12,1,2,3,4,5].includes(mm) : false) continue;
    const md = `${String(mm).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    if (ex.seasonStart && ex.seasonEnd && /^\d{2}-\d{2}$/.test(ex.seasonStart) && /^\d{2}-\d{2}$/.test(ex.seasonEnd)) {
      const inWindow = ex.seasonStart <= ex.seasonEnd
        ? md >= ex.seasonStart && md <= ex.seasonEnd
        : md >= ex.seasonStart || md <= ex.seasonEnd;
      if (!inWindow) continue;
    }
    return true;
  }
  return false;
}

function partnerQuote(ex, guests, participants, dayTrip = false) {
  if (dayTrip) return partnerDayTripPrice({ experience: ex, guestCount: guests, participants });
  const base = Number(ex.publishedBasePrice);
  const unit = ex.publishedPriceUnit;
  if (!(base > 0) || !["perPerson", "perVehicle", "perCharter", "perNight"].includes(unit)) return null;
  const count = unit === "perPerson" ? Number(participants ?? guests) : 1;
  if (!Number.isInteger(count) || count < 1 || (unit === "perPerson" && count > Number(guests))) return null;
  const cents = partnerExperienceTotalCents({ providerUnitPriceDollars: base, quantity: count });
  const label = unit === "perPerson" ? `${count} participant(s) · listed excursion price`
    : unit === "perVehicle" ? `1 ${ex.priceUnitLabel || "vehicle"} · listed excursion price`
    : unit === "perCharter" ? "1 private charter · listed excursion price"
    : "1 night · listed excursion price";
  return { price: cents / 100, label };
}

/* =====================================================
   SHARED BUTTON STYLES
===================================================== */

const primaryButton = `
  inline-flex items-center justify-center
  rounded-xl
  bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500
  px-7 py-3
  font-bold text-white
  shadow-[0_0_20px_rgba(249,115,22,0.35)]
  transition
  hover:brightness-110
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

const secondaryButton = `
  inline-flex items-center justify-center
  rounded-xl
  border border-white/20
  bg-white/5
  px-6 py-3
  font-semibold text-white
  transition
  hover:bg-white/10
`;

// Short display labels are presentation-only; booking IDs remain unchanged.
const EXPERIENCE_SHORT_NAMES = {
  "winter-knik-glacier": "Knik Glacier 4x4",
  "gunsight-alpine-morning": "Alpine Morning Ride",
  "gunsight-frozen-waters": "Snowmachine & Ice Fishing",
  "gunsight-full-day": "Full-Day Snowmachine",
  "gunsight-twilight-ridge": "Twilight Ridge Ride",
  "outboundHeli": "Helicopter Adventures",
  "Ice Climbing Root Glacier!": "Root Glacier Ice Climbing",
  "Mill Tour": "Kennecott Mill Tour",
  "alaskaPremierEnduro": "Guided Dirt Bike Tour",
  "phantomTriRiver": "Talkeetna River Charters",
  "kingForADay": "King for a Day Fishing",
  "gunsightLodge": "Gunsight Mountain Lodge",
  "seacraftHover": "Hovercraft Tours",
};

function getExperienceShortName(experience) {
  const name = EXPERIENCE_SHORT_NAMES[experience.id] || experience.name || "Alaska Experience";
  return name.length > 36 ? `${name.slice(0, 33).trimEnd()}…` : name;
}

function getExperienceTeaser(experience) {
  const description = String(experience.description || experience.desc || "Explore Alaska with an experienced local operator.").trim();
  if (description.length <= 104) return description;
  return `${description.slice(0, 101).replace(/\s+\S*$/, "").trimEnd()}…`;
}

/* =====================================================
   MAIN PLAN YOUR TRIP COMPONENT
===================================================== */
function TripEstimateSidebar({
  experiencePriceItems,
  experienceSubtotal,
  hasUnpricedExperiences,
  needsCustomQuote,
  lodgingCharge,
  selectedAirbnbNights,
  winterNightlyRate,
  transportationCharge,
  jeepRentalTotal,
  billableJeepRentalDays,
  winterJeepRentalRate,
  totalTripEstimate,
  aoeExtendedStayDiscount,
  estimatedDeposit,
  estimatedBalance,
  isSummerExpedition,
  summerExpeditionDays,
  summerArrivalTotal,
  summerGuidedDaysTotal,
  summerDepartureTotal,
  summerAdditionalPassengers,
  summerPassengerTotal,
  expeditionStyle,
summerDailyRate,
summerIncludedArrival,
summerIncludedDeparture,
guestCount,
  winterExpeditionDays,
  winterBaseTotal,
  winterExpeditionDailyRate,
  winterAdditionalGuests,
  winterAdditionalGuestTotal,
}) {


  return (
    <div className="max-h-[calc(100vh-3rem)] overflow-y-auto rounded-3xl border border-orange-400/30 bg-neutral-900 p-6 shadow-xl">
      {/* SUMMER EXPEDITION PRICE BREAKDOWN */}

{isSummerExpedition && (
  <div className="mb-6 rounded-2xl border border-orange-400/30 bg-orange-500/10 p-4">

    <h3 className="text-lg font-bold text-orange-300">
      Your Summer Expedition
    </h3>

    <div className="mt-4 space-y-3 text-sm">

      <div className="flex justify-between gap-3">
        <span>
          {summerExpeditionDays} Expedition Nights ×
          ${summerDailyRate.toLocaleString()}
        </span>

        <span>
          ${summerGuidedDaysTotal.toLocaleString()}
        </span>
      </div>

      {summerAdditionalPassengers > 0 && (
        <div className="flex justify-between gap-3">
          <span>
            {summerAdditionalPassengers} Additional Guest(s) ×
            {summerExpeditionDays} Nights × $200
          </span>

          <span>
            ${summerPassengerTotal.toLocaleString()}
          </span>
        </div>
      )}

      <div className="flex justify-between border-t border-orange-400/30 pt-3 text-lg font-bold">
        <span>Summer Expedition Total</span>

        <span className="text-orange-400">
          ${(
            summerGuidedDaysTotal +
            summerPassengerTotal
          ).toLocaleString()}
        </span>
      </div>
    </div>

    <p className="mt-4 text-xs leading-5 text-neutral-300">
      {expeditionStyle === "tagAlong"
        ? "Guided tag-along expedition. Lodging and airport transportation are not included."
        : "Includes your expedition Jeep or passenger transportation, guided adventures, Airbnb lodging or camping, airport pickup, and airport drop-off. Departure day is included at no additional charge."}
    </p>

  </div>
)}


      



<div className="mb-5 flex items-center justify-between">
        <h3 className="text-xl font-bold">Your Trip Estimate</h3>
        <span className="text-xs font-semibold uppercase tracking-wide text-orange-400">
          {needsCustomQuote ? "Custom Quote" : "Live Pricing"}
        </span>
      </div>

      {needsCustomQuote ? (
        <p className="rounded-xl border border-orange-400/30 bg-orange-500/10 p-4 text-sm text-orange-100">Your selected driver arrangement or unpriced partner experience needs a custom quote. We’ll confirm the price before requesting payment.</p>
      ) : experiencePriceItems.length === 0 && !isSummerExpedition && winterBaseTotal === 0 ? (
        <p className="text-sm text-neutral-400">
          Select experiences to see your estimated trip cost.
        </p>
      ) : (
        <div className="space-y-4">
          {winterBaseTotal > 0 && (
            <div className="grid grid-cols-[1fr_auto] items-start gap-3 border-b border-white/10 pb-3">
              <div><div className="font-semibold">Winter AOE Expedition</div>
                <div className="mt-1 text-xs text-neutral-400">{winterExpeditionDays} day(s) × ${winterExpeditionDailyRate}/day for first guest · Jeep, lodging and transportation included</div>
              </div>
              <div className="shrink-0 font-semibold">${winterBaseTotal.toLocaleString()}</div>
              {winterAdditionalGuestTotal > 0 && <p className="col-span-2 text-xs text-neutral-300">Additional guests: {winterAdditionalGuests} × {winterExpeditionDays} day(s) × $300 = ${winterAdditionalGuestTotal.toLocaleString()}</p>}
            </div>
          )}
          {experiencePriceItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 border-b border-white/10 pb-3"
            >
              <div>
                <div className="font-semibold">{item.name}</div>
                <div className="mt-1 text-xs text-neutral-400">
                  {item.label}
                </div>
              </div>

              <div className="shrink-0 font-semibold">
                {item.price > 0
                  ? `$${item.price.toLocaleString()}`
                  : item.label.startsWith("Included") ? "Included" : "TBD"}
              </div>
            </div>
          ))}




         {/* SHOW SUBTOTAL ONLY FOR WINTER BOOKINGS */}

{!isSummerExpedition && (
  <div className="flex items-center justify-between border-t border-white/20 pt-4">
    <span className="font-semibold">
      Experience Subtotal
    </span>

    <span className="font-bold">
      ${experienceSubtotal.toLocaleString()}
      {hasUnpricedExperiences ? "+" : ""}
    </span>
  </div>
)}

{/* OPTIONAL TRANSPORTATION */}

{transportationCharge > 0 && (
  <div className="flex items-center justify-between gap-4">
    <span className="text-sm text-neutral-300">
      Partner Day-Trip Transportation (round trip, $350 per 4 guests)
    </span>

    <span className="font-semibold">
      ${transportationCharge.toLocaleString()}
    </span>
  </div>
)}

 {aoeExtendedStayDiscount > 0 && (
   <div className="flex items-center justify-between gap-3 text-sm text-emerald-300">
     <span>Extended-stay discount (AOE only)</span>
     <strong>−${aoeExtendedStayDiscount.toFixed(2)}</strong>
   </div>
 )}

 {/* COMPLETE TRIP ESTIMATE */}

<div className="border-t border-orange-400/30 pt-5">

  <div className="flex items-center justify-between gap-4">
    <span className="text-lg font-bold">
      Estimated Trip Total
    </span>

    <span className="text-2xl font-extrabold text-orange-400">
      ${totalTripEstimate.toLocaleString()}
      {hasUnpricedExperiences ? "+" : ""}
    </span>
  </div>

</div>

{/* DEPOSIT */}

<div className="flex items-center justify-between gap-4 text-sm">
  <span className="text-neutral-300">
    Estimated Payment Due Now
  </span>

  <span className="font-semibold">
    ${estimatedDeposit.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}
  </span>
</div>

{/* REMAINING BALANCE */}

<div className="flex items-center justify-between gap-4 text-sm">
  <span className="text-neutral-400">
    Estimated Remaining Balance
  </span>

  <span className="font-semibold">
    ${estimatedBalance.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}
  </span>
</div>

{/* PRICING NOTICE */}

<p className="border-t border-white/10 pt-4 text-xs leading-5 text-neutral-400">
  Estimates are based on your current selections.
  Partner experiences and availability require confirmation.
  Partner reservations are subject to confirmation. Your deposit is based on the displayed quote; lower confirmed costs reduce the balance. Upward adjustments require your agreement.
</p>
        </div>
      )}
    </div>
  );
}
export default function PlanYourTrip() {
  const [detailExperience, setDetailExperience] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [trailLevel, setTrailLevel] = useState("");
  const [selectedPhotographyId, setSelectedPhotographyId] = useState(() => new URLSearchParams(window.location.search).get("photography") || "");

  // Read the package selected from the homepage
  const [searchParams] = useSearchParams();

  const selectedPackageId = searchParams.get("package");
  const requestedExperienceId = searchParams.get("experience");
  const requestedExperience = experiences.find(item => item.id === requestedExperienceId);
  const requestedExperienceHasPrice = requestedExperience && (requestedExperience.operator === "AOE" || Number(requestedExperience.publishedBasePrice) > 0);

  const preselectedPackage = selectedPackageId
    ? getVacationPackageById(selectedPackageId)
    : null;
  const params = new URLSearchParams(window.location.search);

  const requestedPackage = params.get("package");

  const initialPackage = expeditionPackages.find(
    (pkg) => pkg.active && pkg.slug === requestedPackage
  );

  // STEP 1: Dates and guests
  // STEP 2: Choose adventure
  // STEP 3: Existing booking form

  const [step, setStep] = useState(1);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [exitDestination, setExitDestination] = useState(null);
  const navigationApprovedRef = useRef(false);

// STEP 3 — EXPERIENCE CUSTOMIZATION

const [expeditionStyle, setExpeditionStyle] = useState("selfDrive");
const [activityDate, setActivityDate] = useState("");
const [driverCount, setDriverCount] = useState(1);
const [customerRigs, setCustomerRigs] = useState(1);
const [customExpeditionDays, setCustomExpeditionDays] = useState(1);

// Airbnb lodging
const [lodgingOption, setLodgingOption] = useState("none");
const [selectedLodgingDates, setSelectedLodgingDates] = useState([]);

// Transportation and Jeep rental
const [transportationOption, setTransportationOption] = useState("none");
const [jeepRentalDays, setJeepRentalDays] = useState(0);
const [jeepRentalVehicles, setJeepRentalVehicles] = useState(1);

// Partner experience participants
const [experienceParticipants, setExperienceParticipants] = useState({});

// Step 4 — Lodging and additional experiences
const [lodgingNights, setLodgingNights] = useState(0);
const [selectedAddOns, setSelectedAddOns] = useState([]);

// Step 5 — Guest information and review
const [guestInfo, setGuestInfo] = useState({
  name: "",
  email: "",
  phone: "",
  address: "",
  additionalGuests: [],
  notes: "",
});

const [alaskaResident, setAlaskaResident] = useState(false);


  const [blockedDates, setBlockedDates] = useState(new Set());
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  const [dateRangeError, setDateRangeError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadAvailability() {
      setAvailabilityLoading(true);
      setAvailabilityError("");
      try {
        const response = await fetch('/api/calendar-availability', {signal:controller.signal, cache:'no-store'});
        if (!response.ok) throw new Error('Unable to load Google Calendar availability.');
        const data = await response.json();
        if (!Array.isArray(data.blockedDates)) throw new Error('Calendar availability data is incomplete.');
        setBlockedDates(new Set(data.blockedDates));
      } catch (err) {
        if (err.name !== 'AbortError') {
          if (import.meta.env.DEV) {
            // Local preview only: do not treat an unavailable API as a booked calendar.
            setBlockedDates(new Set());
            setAvailabilityError('');
            console.warn('Local preview: Google Calendar is unavailable. Dates are NOT verified. Checkout is disabled.');
          } else {
            setAvailabilityError('Availability is unavailable right now. Please try refreshing before selecting dates.');
          }
        }
      } finally {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      }
    }
    loadAvailability();
    return () => controller.abort();
  }, []);

  const [dayTripOnly, setDayTripOnly] = useState(false);
  const [tripTypeSelected, setTripTypeSelected] = useState(false);
  const [arrivalDate, setArrivalDate] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [guestCount, setGuestCount] = useState(2);

  // Existing primary selection — retained during transition
const [selectedExperience, setSelectedExperience] = useState(
  initialPackage?.slug || ""
);

// Multiple experiences selected for the vacation
const [selectedExperiences, setSelectedExperiences] = useState(
  () => requestedExperienceHasPrice && requestedExperienceId ? [requestedExperienceId] : (preselectedPackage?.experienceIds || [])
);



// Keep in-progress booking details in THIS TAB, not in a server account.
// A draft expires after 24 hours. Stripe/card information is never stored.
const DRAFT_KEY = "aoe-trip-builder-session-v1";
useEffect(() => {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      const record = JSON.parse(raw);
      if (record?.updatedAt && Date.now() - record.updatedAt <= 24 * 60 * 60 * 1000 && record.data) {
        const d = record.data;
        if (Number.isInteger(d.step) && d.step >= 1 && d.step <= 5) setStep(d.step);
        if (typeof d.expeditionStyle === "string") setExpeditionStyle(d.expeditionStyle);
        if (["", "1", "2", "3"].includes(d.trailLevel)) setTrailLevel(d.trailLevel);
        if (typeof d.activityDate === "string") setActivityDate(d.activityDate);
        if (Number.isInteger(d.driverCount)) setDriverCount(d.driverCount);
        if (Number.isInteger(d.customerRigs)) setCustomerRigs(d.customerRigs);
        if (Number.isInteger(d.customExpeditionDays)) setCustomExpeditionDays(d.customExpeditionDays);
        if (typeof d.lodgingOption === "string") setLodgingOption(d.lodgingOption);
        if (Array.isArray(d.selectedLodgingDates)) setSelectedLodgingDates(d.selectedLodgingDates);
        if (typeof d.transportationOption === "string") setTransportationOption(d.transportationOption);
        if (Number.isInteger(d.jeepRentalDays)) setJeepRentalDays(d.jeepRentalDays);
        if (Number.isInteger(d.jeepRentalVehicles)) setJeepRentalVehicles(d.jeepRentalVehicles);
        if (d.experienceParticipants && typeof d.experienceParticipants === "object") setExperienceParticipants(d.experienceParticipants);
        if (Number.isInteger(d.lodgingNights)) setLodgingNights(d.lodgingNights);
        if (Array.isArray(d.selectedAddOns)) setSelectedAddOns(d.selectedAddOns);
        if (d.guestInfo && typeof d.guestInfo === "object" && !Array.isArray(d.guestInfo)) setGuestInfo(d.guestInfo);
        if (typeof d.alaskaResident === "boolean") setAlaskaResident(d.alaskaResident);
        if (typeof d.dayTripOnly === "boolean") setDayTripOnly(d.dayTripOnly);
        if (typeof d.tripTypeSelected === "boolean") setTripTypeSelected(d.tripTypeSelected);
        else if (d.dayTripOnly || d.arrivalDate || d.departureDate || d.step > 1) setTripTypeSelected(true);
        if (typeof d.arrivalDate === "string") setArrivalDate(d.arrivalDate);
        if (typeof d.departureDate === "string") setDepartureDate(d.departureDate);
        if (Number.isInteger(d.guestCount)) setGuestCount(d.guestCount);
        if (typeof d.selectedExperience === "string") setSelectedExperience(d.selectedExperience);
        if (typeof d.selectedPhotographyId === "string" && photographyAddOns.some(p => p.id === d.selectedPhotographyId)) setSelectedPhotographyId(d.selectedPhotographyId);
        if (Array.isArray(d.selectedExperiences)) {
          const selected = new Set(d.selectedExperiences);
          // A newly opened experience link still retains the visitor's choice.
          if (requestedExperienceHasPrice && requestedExperienceId) selected.add(requestedExperienceId);
          setSelectedExperiences([...selected]);
        }
        setDraftRestored(true);
      } else window.sessionStorage.removeItem(DRAFT_KEY);
    }
  } catch { /* Browsers that block session storage can still use the form. */ }
  setDraftReady(true);
  // Restore once per mount; incoming URL parameters are captured on first render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

useEffect(() => {
  if (!draftReady) return;
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
      updatedAt: Date.now(),
      data: {
        step, expeditionStyle, activityDate, trailLevel, driverCount, customerRigs,
        customExpeditionDays, lodgingOption, selectedLodgingDates,
        transportationOption, jeepRentalDays, jeepRentalVehicles,
        experienceParticipants, lodgingNights, selectedAddOns, guestInfo,
        alaskaResident, dayTripOnly, tripTypeSelected, arrivalDate, departureDate, guestCount,
        selectedExperience, selectedExperiences, selectedPhotographyId,
      },
    }));
  } catch { /* Saving is best-effort in private-browsing modes. */ }
}, [draftReady, step, expeditionStyle, activityDate, trailLevel, driverCount, customerRigs,
  customExpeditionDays, lodgingOption, selectedLodgingDates,
  transportationOption, jeepRentalDays, jeepRentalVehicles,
  experienceParticipants, lodgingNights, selectedAddOns, guestInfo,
  alaskaResident, dayTripOnly, tripTypeSelected, arrivalDate, departureDate, guestCount,
  selectedExperience, selectedExperiences, selectedPhotographyId]);

useEffect(() => {
  if (!draftReady) return;
  setSelectedExperiences(current => {
    const next=current.filter(id => id === SUMMER_OFFROAD_DAY_ID || experiences.some(ex => ex.id === id && ex.active !== false && ex.tripBuilder !== false));
    return next.length === current.length ? current : next;
  });
}, [draftReady]);

const hasBookingProgress = Boolean(tripTypeSelected || arrivalDate || departureDate || step > 1 ||
  selectedExperiences.length || selectedPhotographyId || guestInfo.name?.trim() || guestInfo.email?.trim());

useEffect(() => {
  if (!draftReady || !hasBookingProgress) return;
  // A duplicate same-URL history entry lets us intercept the browser Back button
  // without letting React Router unmount the booking form first.
  const marker = "aoe-trip-builder-back-guard";
  if (window.history.state?.aoeTripGuard !== marker) {
    window.history.pushState({ ...window.history.state, aoeTripGuard: marker }, "", window.location.href);
  }
  const onBrowserBack = () => {
    if (navigationApprovedRef.current) return;
    window.history.pushState({ ...window.history.state, aoeTripGuard: marker }, "", window.location.href);
    setExitDestination("/");
  };
  const onBeforeUnload = (event) => {
    if (navigationApprovedRef.current) return;
    event.preventDefault();
    event.returnValue = ""; // Browsers show their own standard warning text.
  };
  const onCheckoutRedirect = () => { navigationApprovedRef.current = true; };
  const onPageShow = (event) => {
    // If Back restores this page from the browser's cache after Stripe,
    // navigation protection must be active again.
    if (event.persisted) navigationApprovedRef.current = false;
  };
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("popstate", onBrowserBack);
  window.addEventListener("beforeunload", onBeforeUnload);
  window.addEventListener("aoe:checkout-redirect", onCheckoutRedirect);
  return () => {
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("popstate", onBrowserBack);
    window.removeEventListener("beforeunload", onBeforeUnload);
    window.removeEventListener("aoe:checkout-redirect", onCheckoutRedirect);
  };
}, [draftReady, hasBookingProgress]);

function requestExit(event, destination) {
  if (!hasBookingProgress) return;
  event.preventDefault();
  setExitDestination(destination);
}

// Available overnight dates, excluding departure day
const lodgingDates = [];

if (arrivalDate && departureDate) {
  const current = new Date(`${arrivalDate}T12:00:00`);
  const end = new Date(`${departureDate}T12:00:00`);

  while (current < end) {
    lodgingDates.push(
      `${current.getFullYear()}-${String(
        current.getMonth() + 1
      ).padStart(2, "0")}-${String(
        current.getDate()
      ).padStart(2, "0")}`
    );

    current.setDate(current.getDate() + 1);
  }
}

// Experiences chosen in Step 2
const hasKnik = selectedExperiences.includes("winter-knik-glacier");

const hasCustomExpedition = selectedExperiences.includes(
  "custom-offroad-expedition"
);

const selectedPartnerExperiences = experiences.filter(
  (experience) =>
    selectedExperiences.includes(experience.id) &&
    experience.operator !== "AOE"
);

const partnerExperienceCount = selectedPartnerExperiences.length;

  // Determine the operating season from the selected travel dates.
const tripSeason = getOperatingSeason(arrivalDate);
const photographyForTrip = photographyAddOns.filter(item => !arrivalDate || item.season === "year-round" ||
  (Array.isArray(item.availableMonths) && item.availableMonths.includes(Number(arrivalDate.slice(5,7)))));
useEffect(() => {
  if (selectedPhotographyId && (dayTripOnly || (arrivalDate && !photographyForTrip.some(x => x.id === selectedPhotographyId)))) {
    setSelectedPhotographyId("");
  }
}, [selectedPhotographyId, dayTripOnly, arrivalDate]);
const aoeDayTripSeatsValid = Number(guestCount) >= 1 && Number(guestCount) <= 13 &&
  Number(driverCount) >= 0 && Number(driverCount) <= 2 &&
  Number(driverCount) <= Number(guestCount) && Number(guestCount) - Number(driverCount) <= 11;


  const today = getTodayLocal();
  const bookingLastDate = dateMonthsAhead(today, BOOKING_MONTHS_AHEAD);

  const arrival = parseDate(arrivalDate);
  const departure = parseDate(departureDate);

  const nights =
    arrival && departure
      ? Math.round(
          (departure.getTime() - arrival.getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : 0;

  // A preselected Hatcher Pass tour must not carry into a different season.
  useEffect(() => {
    if (!arrivalDate || !departureDate || departureDate < arrivalDate) return;
    setSelectedExperiences((current) => {
      const next = current.filter((id) => {
        const experience = experiences.find((item) => item.id === id);
        return experience?.operator !== "Hatcher Pass ATV Tours" ||
          experience?.priceUnitLabel !== "UTV" ||
          experienceAvailableDuringTrip(experience, arrivalDate, departureDate);
      });
      return next.length === current.length ? current : next;
    });
  }, [arrivalDate, departureDate]);

  // A multi-day winter expedition includes a scheduled Knik Glacier day.
  // Preselect it when dates qualify; do not add a separate charge for it.
  useEffect(() => {
    setSelectedExperiences((current) => {
      const id = "winter-knik-glacier";
      const included = !dayTripOnly && tripSeason === "winter" && nights >= 2;
      if (included && !current.includes(id)) return [id, ...current];
      if (!included && current.includes(id)) return current.filter((value) => value !== id);
      return current;
    });
  }, [tripSeason, nights, dayTripOnly]);

// ==========================================
// WINTER EXPEDITION PRICING
// ==========================================

// Calculate billable winter days.
// November 22–24 = 2 days.
// Same-day bookings = 0 expedition days.
const winterExpeditionDays =
  tripSeason === "winter" && nights > 0
    ? nights
    : 0;

// First guest: $600/day.
// Each additional guest: $300/day.
const winterAdditionalGuests = Math.max(
  0,
  Number(guestCount) - 1
);

const winterAdditionalGuestTotal =
  winterExpeditionDays *
  winterAdditionalGuests *
  SEASONAL_RATES.winter.additionalGuestDay;

const winterBaseTotal =
  winterExpeditionDays * SEASONAL_RATES.winter.expeditionDay +
  winterAdditionalGuestTotal;

// Same-day winter bookings have no expedition daily charge.
const winterIsStandaloneDayTrip =
  tripSeason === "winter" && nights === 0;

// Standalone partner trips need their own round-trip transport. One
// transport charge covers up to four guests; a fifth guest adds another
// $350 block. Multi-day transportation calculations remain unchanged.
const dayTripPartnerTransportationTotal = dayTripOnly && selectedPartnerExperiences.length > 0
  ? partnerDayTripTransport(Number(guestCount))
  : 0;
const winterPartnerTransportationTotal = winterIsStandaloneDayTrip ? dayTripPartnerTransportationTotal : 0;
const summerDayPartnerTransportationTotal = dayTripOnly && tripSeason === "summer" ? dayTripPartnerTransportationTotal : 0;

// Legacy fields intentionally zero: remove optional lodging/rental pricing.
const selectedAirbnbNights = 0;
const airbnbTotal = 0;
const partnerTransportationTotal = dayTripPartnerTransportationTotal;
const winterActivityDays = winterExpeditionDays;
const winterBookedExcursionDays = selectedPartnerExperiences.length + (winterIsStandaloneDayTrip && hasKnik ? 1 : 0);
const availableJeepRentalDays = 0;
const billableJeepRentalDays = 0;
const jeepRentalTotal = 0;
const additionalServicesTotal = 0;

// ==========================================
// SUMMER EXPEDITION PRICING
// ==========================================

// Arrival and departure are charged separately.
// Every full day between them is an expedition day.

// ==========================================
// SUMMER EXPEDITION PRICING
// ==========================================

// Each overnight stay is a billable expedition day.
// Example: Wednesday arrival through Saturday departure
// = 3 expedition nights.
// Airport pickup and departure-day drop-off are included.

const summerExpeditionDays = Math.max(0, nights);

// No separate arrival or departure fees.
const summerArrivalTotal = 0;
const summerDepartureTotal = 0;

const summerDailyRate =
  expeditionStyle === "tagAlong"
    ? 350
    : expeditionStyle === "rideAlong"
      ? 350 * Number(guestCount)
      : SEASONAL_RATES.summer.expeditionDay;

const summerAdditionalPassengers =
  tripSeason === "summer" && expeditionStyle === "selfDrive"
    ? Math.max(0, Number(guestCount) - 1)
    : 0;

const summerPassengerTotal =
  summerAdditionalPassengers *
  SEASONAL_RATES.summer.additionalGuestDay *
  summerExpeditionDays;

const summerGuidedDaysTotal =
  tripSeason === "summer"
    ? summerDailyRate * summerExpeditionDays
    : 0;

const summerIncludedArrival = 0;
const summerIncludedDeparture = 0;

const summerExpeditionTotal =
  summerGuidedDaysTotal + summerPassengerTotal;

  // ==========================================
// LIVE EXPERIENCE ESTIMATE
// ==========================================

// Summer expeditions are automatically included with summer dates.
// Customers only select additional experiences.

const isSummerExpedition =
  tripSeason === "summer" && summerExpeditionDays > 0;

const selectedExperienceDetails = selectedExperiences
  .filter((id) => id !== "custom-offroad-expedition")
  .map((id) => id === SUMMER_OFFROAD_DAY_ID ? SUMMER_OFFROAD_DAY : experiences.find((item) => item.id === id))
  .filter(Boolean);

const experiencePriceItems = selectedExperienceDetails.map(
  (experience) => {

    let price = 0;
    let label = "";

    // Summer expedition
    if (
      experience.id === "custom-offroad-expedition" &&
      tripSeason === "summer"
    ) {
      price = summerExpeditionTotal;
      label = `${summerExpeditionDays} expedition days + arrival/departure`;
    }

    // One-day summer guided AOE wheeling, using the currently published summer rates.
    else if (experience.id === SUMMER_OFFROAD_DAY_ID) {
      const drivers = Math.min(Number(driverCount), Number(guestCount), 2);
      const passengers = Math.max(0, Number(guestCount) - drivers);
      price = aoeDayTripSeatsValid ? dayTripSeatTotal({ season: "summer", guests: Number(guestCount), drivers }) : 0;
      label = aoeDayTripSeatsValid
        ? `${drivers} driver(s) × $${DAY_TRIP_DRIVER_RATES.summer.toLocaleString()}, ${passengers} passenger(s) × $${DAY_TRIP_PASSENGER_RATES.summer.toLocaleString()} · Level ${trailLevel || "not chosen"}`
        : "AOE Jeep seat capacity exceeded — request a custom quote";
    }

    // Winter Knik Glacier
    else if (experience.id === "winter-knik-glacier") {
      const drivers = Math.min(
        Number(driverCount),
        Number(guestCount),
        2
      );

      const passengers = Math.max(
        0,
        Number(guestCount) - drivers
      );

      price = winterIsStandaloneDayTrip && aoeDayTripSeatsValid
        ? dayTripSeatTotal({ season: "winter", guests: Number(guestCount), drivers })
        : 0; // Knik is included in the multi-day winter expedition rate.

      label = winterIsStandaloneDayTrip
        ? (aoeDayTripSeatsValid ? `${drivers} driver(s) × $${DAY_TRIP_DRIVER_RATES.winter}, ${passengers} passenger(s) × $${DAY_TRIP_PASSENGER_RATES.winter} · Level ${trailLevel || "not chosen"}` : "AOE Jeep seat capacity exceeded — request a custom quote")
        : `Included in winter expedition (${drivers} driver(s), ${passengers} passenger(s))`;
    }

    // Use the same partner markup and rounding as checkout.
    else if (experience.operator !== "AOE") {
      const quoted = partnerQuote(experience, guestCount, experienceParticipants[experience.id], dayTripOnly);
      price = quoted?.price ?? 0;
      label = quoted?.label ?? (getPartnerPriceInfo(experience) ? "Listed estimate · confirm price before checkout" : "Pricing confirmed by your guide");
    }
    else {
      label = "Pricing confirmed by your guide";
    }

    return {
      id: experience.id,
      name: experience.name,
      price,
      label,
      estimated: true,
    };
  }
);

const aoeBaseTotal = (isSummerExpedition ? summerExpeditionTotal : 0) + winterBaseTotal;
const extendedStayRate = extendedStayDiscountRate(nights);
const aoeExtendedStayDiscount = Math.round(aoeBaseTotal * extendedStayRate * 100) / 100;
const experienceSubtotal =
  experiencePriceItems.reduce((total, item) => total + item.price, 0) +
  aoeBaseTotal;

// ==========================================
// COMPLETE TRIP ESTIMATE
// ==========================================

// Summer expedition lodging and transportation are included.
// Winter lodging is optional and priced separately.

const lodgingCharge = 0; // Included in winter AOE daily expedition rate

const transportationCharge = dayTripPartnerTransportationTotal;

// No standalone Jeep rental is offered in this booking model.
const totalTripEstimate =
  experienceSubtotal -
  aoeExtendedStayDiscount +
  lodgingCharge +
  transportationCharge +
  jeepRentalTotal;

const daysUntilArrival = arrival
  ? Math.ceil((arrival.getTime() - parseDate(today).getTime()) / 86400000)
  : null;
const paymentDueNow = daysUntilArrival !== null && daysUntilArrival <= 14
  ? totalTripEstimate
  : totalTripEstimate * BOOKING_RATES.depositPercent;
const estimatedDeposit = paymentDueNow;

const estimatedBalance =
  totalTripEstimate - estimatedDeposit;


const hasUnpricedExperiences = selectedPartnerExperiences.some(
  (experience) => !partnerQuote(experience, guestCount, experienceParticipants[experience.id], dayTripOnly)
);




// ==========================================
// AVAILABLE EXPERIENCE DAYS
// ==========================================

// Winter single-day trips allow one experience.
// Arrival and departure are travel days, not scheduled adventure days.
// Example: arrival 18th, departure 22nd => activities on 19th, 20th, 21st.
// Standalone same-day winter excursions are a separate booking type.
const availableAdventureDays =
  dayTripOnly ? 1 : Math.max(0, nights - 1);

// The included Knik tour is one scheduled winter activity, but it is not
// charged twice. Count it against the available adventure-day schedule.
  const usedAdventureDays = dayTripOnly
    ? selectedExperiences.filter(id => id !== "custom-offroad-expedition").length
    : partnerExperienceCount + (tripSeason === "winter" && hasKnik ? 1 : 0);

// ==========================================
// EXPERIENCE SELECTION
// ==========================================

function toggleExperience(experienceId) {
  setSelectedExperiences((current) => {

    // Multi-day winter Knik is included and cannot be removed.
    if (experienceId === "winter-knik-glacier" && !dayTripOnly && tripSeason === "winter" && nights > 0) return current;
    if (dayTripOnly) {
      if (current.includes(experienceId)) return [];
      if (experienceId === SUMMER_OFFROAD_DAY_ID) return tripSeason === "summer" ? [experienceId] : current;
      const candidate = experiences.find(ex => ex.id === experienceId && (ex.operator !== "AOE" || experienceId === "winter-knik-glacier"));
      if (!candidate || (experienceId === "winter-knik-glacier" && !KNIK_DAY_TRIP_MONTHS.includes(arrival?.getUTCMonth() + 1)) ||
          !experienceAvailableDuringTrip(candidate, arrivalDate, departureDate)) return current;
      // Exactly one chosen adventure for a day trip; changing it replaces the old one.
      return [experienceId];
    }

    // Clicking an already-selected experience removes it.
    if (current.includes(experienceId)) {
      return current.filter((id) => id !== experienceId);
    }

    // Unpriced excursions remain selectable, but every additional activity
    // requires an available adventure day. Knik already occupies one day on
    // multi-day winter trips. Count from CURRENT state to prevent rapid clicks
    // adding more excursions than the trip can accommodate.
    const candidate = experiences.find(ex => ex.id === experienceId);
    if (!candidate || !experienceAvailableDuringTrip(candidate, arrivalDate, departureDate)) return current;
    const scheduledAddOns = current.filter(id =>
      experiences.some(ex => ex.id === id && ex.operator !== "AOE")
    ).length;
    const includedKnikDays = tripSeason === "winter" && current.includes("winter-knik-glacier") ? 1 : 0;
    const scheduledDays = scheduledAddOns + includedKnikDays;
    if (scheduledDays >= availableAdventureDays) return current;
    return [...current, experienceId];
  });
}

  const datesValid =
    !!arrival &&
    !!departure &&
    tripTypeSelected && arrivalDate >= today && arrivalDate <= bookingLastDate && departureDate <= bookingLastDate &&
    (dayTripOnly ? nights === 0 : (tripSeason === "winter" ? nights >= 2 : nights >= 1)) &&
    nights <= 365 && !availabilityLoading && !availabilityError && !rangeIncludesBlockedDay(arrivalDate, departureDate, blockedDates);

  const guestsValid =
    Number.isInteger(Number(guestCount)) &&
    Number(guestCount) >= 1 &&
    Number(guestCount) <= 30;

  const activePackages = expeditionPackages.filter(
    (pkg) => pkg.active
  );

  const availablePackages = activePackages.filter((pkg) =>
    packageAvailableForDates(
      pkg,
      arrivalDate,
      departureDate
    )
  );

  // Only display active offerings available during the chosen dates.
  // Checking arrival through departure inclusively supports same-day Knik tours.
  const visibleExperiences = experiences.filter((experience) => {
    if (!experience.id || experience.category === "partner-information") return false;
    if (tripSeason === "summer" && experience.operator === "AOE") return false;
    if (experience.operator === "AOE" && experience.active !== true) return false;
    if (experience.active === false || experience.tripBuilder === false) return false;
    // Unpriced currently offered partner tours may be requested as custom quotes.
    return experienceAvailableDuringTrip(experience, arrivalDate, departureDate);
  });

  const primaryAOEExperiences = visibleExperiences.filter((experience) => experience.operator === "AOE");

  const partnerAddOns = visibleExperiences.filter((experience) => {
    if (experience.operator === "AOE") return false;
    // Same-day tours are experiences, not overnight lodging bookings.
    if (dayTripOnly && ["lodging", "camping", "accommodation"].includes(String(experience.category || "").toLowerCase())) return false;
    return true;
  });
  const isSummerDayTrip = dayTripOnly && tripSeason === "summer";
  // Summer day trips with priced experiences go through Stripe, just like winter.
  // A partner with no confirmed published price must first receive an inquiry.
  // Multi-day summer pricing still assumes one AOE driving seat.
  const needsCustomQuote = Boolean(selectedPhotographyId) || selectedPartnerExperiences.some(x => x.bookingMode === "quoteOnly") || (dayTripOnly && (hasUnpricedExperiences ||
    (!aoeDayTripSeatsValid && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier")))) ||
    (tripSeason === "summer" && !dayTripOnly && expeditionStyle === "selfDrive" && driverCount !== 1);

  const selectedPackage = availablePackages.find(
    (pkg) => pkg.slug === selectedExperience
  );

  // Day-trip checkout requires one AOE or partner activity; longer expeditions
  // can continue without additional paid partner excursions.
  const canContinue =
    step === 1
      ? datesValid && guestsValid && (driverCount >= 0 && driverCount <= Math.min(2, Number(guestCount))) && (!dayTripOnly || (Number(guestCount) - driverCount <= 11 || !selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier"))) && (tripSeason !== "summer" || dayTripOnly || summerExpeditionDays >= 1)
      : step === 2
        ? !dayTripOnly || (selectedExperiences.length === 1 && usedAdventureDays === 1 &&
            (!selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") || ["1", "2", "3"].includes(trailLevel)))
        : step === 3
          ? (!hasKnik || (
              driverCount >= 0 && driverCount <= 2 &&
              driverCount <= Number(guestCount) &&
              Number(guestCount) - driverCount <= 11
            )) &&
            (!dayTripOnly || (selectedExperiences.length === 1 && usedAdventureDays === 1))
          : step === 4;

  function selectExperience(value) {
    setSelectedExperience(value);

    const url =
      value && value !== "custom"
        ? `/plan-your-trip?package=${encodeURIComponent(value)}`
        : "/plan-your-trip";

    window.history.replaceState(window.history.state || {}, "", url);
  }

  function chooseBookingType(standaloneKnik) {
    if (tripTypeSelected && dayTripOnly === standaloneKnik) return;
    setTripTypeSelected(true);
    setDayTripOnly(standaloneKnik);
    setDriverCount(standaloneKnik ? 0 : 1);
    setGuestCount(current => Math.min(Number(current), 30));
    setArrivalDate("");
    setDepartureDate("");
    setDateRangeError("");
    setSelectedExperiences(standaloneKnik
      ? (requestedExperienceId && requestedExperience?.operator !== "AOE" ? [requestedExperienceId] : [])
      : (requestedExperienceHasPrice && requestedExperienceId ? [requestedExperienceId] : (preselectedPackage?.experienceIds || [])));
    setExperienceParticipants({});
    setTrailLevel("");
  }

  function handleContinue() {
  if (!canContinue) return;

  if (step === 1) {
    if (
      selectedExperience !== "custom" &&
      !availablePackages.some(
        (pkg) => pkg.slug === selectedExperience
      )
    ) {
      selectExperience("");
    }

    setStep(2);
  }

  if (step === 2) {
    // Preserve the customer's selections from Step 1.
    setStep(3);
  }

  if (step === 3) {
  setStep(4);
}

if (step === 4) {
  setStep(5);
}

  window.scrollTo({ top: 0, behavior: "smooth" });
}

  function handleBack() {
    if (step > 1) {
      setStep(step - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const isCustomBooking =
    step === 3 && selectedExperience === "custom";

  const isPackageBooking =
    step === 3 && selectedExperience !== "custom";

  // Shared card for the progressive summer and winter add-on explorers.
  const renderAddOnCard = (experience) => {
                          const selected = selectedExperiences.includes(experience.id);
                          let priceLabel = "Price available upon request";
                           const quote = experience.operator !== "AOE"
                             ? partnerQuote(experience, guestCount, experienceParticipants[experience.id], dayTripOnly) : null;
                          const priceInfo = getPartnerPriceInfo(experience);
                          const needsQuote = experience.operator !== "AOE" && !quote;
                           if (dayTripOnly && quote) {
                             priceLabel = `$${quote.price.toLocaleString()} for your selected group · ${quote.label}`;
                           } else if (priceInfo) {
                             const unitLabel = priceInfo.unitLabel ? `/${priceInfo.unitLabel}` : {perPerson:"/person",perVehicle:"/vehicle",perCharter:"/charter",perNight:"/night"}[priceInfo.unit];
                             priceLabel = `From $${priceInfo.customerPrice.toLocaleString("en-US")}${unitLabel} · estimated${quote ? "" : " · confirm before checkout"}`;
                           } else if (experience.pricingType === "driverPassenger") {
                             priceLabel = winterIsStandaloneDayTrip
                               ? `From $${DAY_TRIP_PASSENGER_RATES.winter}/passenger`
                               : "Included with winter vacation";
                           }

                          const adventureDaysFull = !dayTripOnly && !selected && usedAdventureDays >= availableAdventureDays;
                          return (
                            <article
                              key={experience.id}
                              className={`group flex min-w-0 flex-col overflow-hidden rounded-xl border text-left transition ${selected ? "border-orange-400 bg-orange-500/10" : "border-white/15 bg-neutral-900"}`}
                            >
                              <div className="relative aspect-video w-full overflow-hidden bg-black">
                                {experience.image ? (
                                  <img src={experience.image} alt="" loading="lazy" className="h-full w-full object-contain" />
                                ) : (
                                  <div className="flex h-full items-center justify-center px-3 text-center text-xs text-neutral-500">Photo coming soon</div>
                                )}
                                <span className={`absolute right-2 top-2 rounded-full px-2 py-1 text-[10px] font-extrabold ${selected ? "bg-orange-500 text-black" : "bg-black/75 text-white"}`}>
                                  {selected ? "✓ ADDED" : "+ ADD"}
                                </span>
                              </div>
                              <div className="flex flex-1 flex-col p-3">
                                <p className="truncate text-[10px] font-bold uppercase tracking-wide text-orange-300" title={experience.operator}>
                                  {experience.operator === "AOE" ? "Alaska Off-Road Expedition" : experience.operator}
                                </p>
                                <h4 className="mt-1 min-h-[2.6rem] text-sm font-bold leading-snug text-white sm:text-base">
                                  {getExperienceShortName(experience)}
                                </h4>
                                <p className="mt-1 flex-1 text-xs leading-4 text-neutral-400" style={{display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
                                  {getExperienceTeaser(experience)}
                                </p>
                                <div className="mt-3 border-t border-white/10 pt-2 text-xs font-bold text-white">
                                  {priceLabel}
                                </div>
                                <button type="button" onClick={() => setDetailExperience(experience)} className="mt-3 w-full rounded-lg border border-white/30 px-2 py-2 text-xs font-bold text-white hover:bg-white/10">View Details</button>
                                <button type="button" onClick={() => toggleExperience(experience.id)} disabled={adventureDaysFull} aria-pressed={selected} className="mt-2 w-full rounded-lg border border-orange-400/60 bg-orange-500/10 px-2 py-2 text-xs font-bold text-orange-200 hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-40">
                                  {selected ? "✓ Selected — Remove" : adventureDaysFull ? "All adventure days scheduled" : dayTripOnly ? "Choose this tour" : needsQuote ? "+ Add · price pending" : "+ Add to trip"}
                                </button>
                              </div>
                            </article>
                          );
  };

  const quoteSelectedNames = selectedExperiences.map(id => {
    if (id === SUMMER_OFFROAD_DAY_ID) return SUMMER_OFFROAD_DAY.name;
    return experiences.find(ex => ex.id === id)?.name || id;
  });
  const quoteSummary = [
    `Planning step: ${step} of 5`,
    `Trip type: ${tripTypeSelected ? (dayTripOnly ? "Day Trip" : "Multi-Day Trip") : "Not chosen yet"}`,
    `Season: ${tripSeason || "Not determined yet"}`,
    `Requested dates: ${arrivalDate || "Not chosen"}${departureDate && departureDate !== arrivalDate ? ` to ${departureDate}` : ""}`,
    `Guests: ${guestCount} (${driverCount} would like to drive an AOE Jeep, ${Math.max(0, guestCount - driverCount)} riding)`,
    `Driving style: ${expeditionStyle === "tagAlong" && !dayTripOnly ? `Own vehicle / ${customerRigs} rig(s)` : dayTripOnly ? "AOE guided or partner day trip" : expeditionStyle}`,
    `Requested trail difficulty: ${dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") ? `Level ${trailLevel || "not chosen"}` : "Not applicable"}`,
    `Experiences: ${quoteSelectedNames.length ? quoteSelectedNames.join("; ") : "None selected yet"}`,
    `Photography / elopement: ${photographyAddOns.find(x => x.id === selectedPhotographyId)?.name || "Not selected"} — custom quote only`,
    ...selectedPartnerExperiences.map(ex => `${ex.name} participants: ${experienceParticipants[ex.id] || guestCount}`),
    `Lodging selection: ${lodgingOption}; nights requested: ${selectedLodgingDates.length}`,
    `Airport transportation: ${transportationOption}`,
    `Partner day-trip transfer: ${dayTripOnly && selectedPartnerExperiences.length > 0 ? `$${dayTripPartnerTransportationTotal} for ${Math.ceil(Number(guestCount) / 4)} group(s) of up to four` : "Not selected"}`,
    `Estimated total for currently priced selections: ${needsCustomQuote ? "Custom quote required" : ((tripTypeSelected && arrivalDate && selectedExperiences.length > 0) || nights > 0) ? `$${totalTripEstimate.toFixed(2)}` : "Not yet available"}${hasUnpricedExperiences ? " (excludes unpriced excursions)" : ""}`,
    `Notes: ${guestInfo.notes || "None"}`,
    ...((guestInfo.additionalGuests || []).filter(g => g?.name || g?.email || g?.phone).map((g,i) => `Additional guest ${i+2}: ${g.name || "Name TBD"} | ${g.email || "Email TBD"} | ${g.phone || "Phone TBD"}`)),
    `Availability status: inquiry only; no dates held`,
  ].join("\n");

  const submitAnytimeQuote = async () => {
    const response = await fetch("/api/quote", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        form: {
          name: guestInfo.name?.trim() || "", email: guestInfo.email?.trim() || "",
          phone: guestInfo.phone?.trim() || "", dates: arrivalDate ? `${arrivalDate}${departureDate && departureDate !== arrivalDate ? ` to ${departureDate}` : ""}` : "Dates not selected",
          message: quoteSummary,
          source: `Trip Builder — quote from step ${step}`,
        },
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "We couldn't send this quote request. Please try again.");
  };

  /* =====================================================
     PAGE HEADER
  ===================================================== */

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {exitDestination && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 p-4" role="presentation">
          <div role="alertdialog" aria-modal="true" aria-labelledby="leave-trip-title" aria-describedby="leave-trip-description" className="w-full max-w-lg rounded-2xl border border-orange-400/40 bg-neutral-900 p-6 shadow-2xl sm:p-8">
            <h2 id="leave-trip-title" className="text-2xl font-extrabold">Leave your trip planner?</h2>
            <p id="leave-trip-description" className="mt-3 leading-6 text-neutral-300">
              Are you sure you want to go back? Your reservation isn't complete yet. Your choices are saved in this tab when browser storage is available, so you can continue if you return.
            </p>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" autoFocus onClick={() => setExitDestination(null)} className="rounded-xl bg-orange-500 px-5 py-3 font-bold text-white hover:bg-orange-400">Keep Planning</button>
              <button type="button" onClick={() => { navigationApprovedRef.current = true; window.location.assign(exitDestination); }} className="rounded-xl border border-white/30 px-5 py-3 font-bold text-white hover:bg-white/10">Leave Trip Planner</button>
            </div>
          </div>
        </div>
      )}
      {draftRestored && (
        <p role="status" className="bg-orange-500/10 px-4 py-2 text-center text-sm font-semibold text-orange-200">
          Your previous trip selections have been restored in this tab.
        </p>
      )}
      <ExperienceDetailsModal experience={detailExperience} onClose={() => setDetailExperience(null)} />
      <TripQuoteModal open={quoteOpen} onClose={() => setQuoteOpen(false)} onSubmit={submitAnytimeQuote}
        guestInfo={guestInfo} setGuestInfo={setGuestInfo} tripSummary={quoteSummary} />

      <header className="border-b border-white/10 bg-neutral-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">

          <a href="/" onClick={event => requestExit(event, "/")} className="flex items-center gap-3">
            <img
              src="/images/Newlogo.png"
              alt="Alaska Offroad Expedition"
              className="h-10 w-10 object-contain"
            />

            <span className="text-sm font-bold sm:text-base">
              Alaska Offroad Expedition
            </span>
          </a>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setQuoteOpen(true)} className="rounded-xl border border-orange-400/60 bg-orange-500/15 px-3 py-2 text-xs font-extrabold text-orange-200 hover:bg-orange-500/25 sm:px-4 sm:text-sm">Get a Quote</button>
            <a href="/#merch" onClick={event => requestExit(event, "/#merch")} className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">Merch</a>
          <a
            href="/"
            onClick={event => requestExit(event, "/")}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            Home
          </a>
          </div>

        </div>
      </header>

     

            {/* =================================================
          BOOKING FORMS + SHARED PRICING SIDEBAR
      ================================================= */}

      <div className="mx-auto grid max-w-[1600px] items-start gap-8 px-4 lg:grid-cols-[minmax(0,1fr)_340px]">

        {/* LEFT — TRIP BUILDER */}
        <div className="min-w-0">

      {step === 3 ? (
        <main className="w-full min-w-0 px-4 pb-32 pt-10">
          <div className="mb-8 text-center">
            <div className="text-sm font-bold uppercase tracking-widest text-orange-400">Step 3 — Customize Your Trip</div>
            <h1 className="mt-3 text-4xl font-extrabold">{dayTripOnly ? "Your Day Trip Details" : "Your Expedition Details"}</h1>
            <p className="mt-3 text-neutral-300">{dayTripOnly && tripSeason === "summer" && selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID) ? "We'll use your experience level and preferences to plan the right trails together. You can add your preferences in Step 5 or request a quote now." : "We'll coordinate the activity schedule and travel logistics. No need to choose excursion dates."}</p>
          </div>

          <div className="space-y-6">
            {tripSeason === "summer" && !dayTripOnly && (
              <section className="rounded-3xl border border-orange-400/30 bg-orange-500/10 p-6">
                <h2 className="text-2xl font-bold">Your Summer Expedition</h2>
                <p className="mt-3 text-neutral-200">{summerExpeditionDays} full guided expedition days, {guestCount} traveler(s).</p>
                <p className="mt-3 text-sm text-neutral-300">
                  {expeditionStyle === "tagAlong"
                    ? "You'll follow your guide in your own off-road vehicle. Airbnb, airport transfers, and vehicle rental are not included."
                    : "Guided expedition vehicle use, overnight arrangements at AOE lodging or campsites, and airport pickup/drop-off are included in your expedition price."}
                </p>
                <p className="mt-4 font-extrabold text-orange-300">${summerExpeditionTotal.toLocaleString()} base expedition</p>
              </section>
            )}

            {hasKnik && tripSeason === "winter" && (
              <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
                <h2 className="text-2xl font-bold">Winter Knik Glacier — Drive or Ride</h2>
                <p className="mt-2 text-neutral-400">Drive an AOE Jeep while following your guide in another vehicle, or ride as a passenger.</p>
                <label className="mt-5 block font-semibold" htmlFor="knik-drivers">{winterIsStandaloneDayTrip ? "Number of drivers — $695 each" : "Number of drivers — included"}</label>
                <select id="knik-drivers" value={Math.min(driverCount, Number(guestCount), 2)}
                  onChange={(event) => setDriverCount(Number(event.target.value))}
                  className="mt-2 w-full max-w-xs rounded-xl border border-white/20 bg-neutral-800 px-4 py-4">
                  {Array.from({length: Math.min(2, Number(guestCount)) + 1}, (_, index) => index).map(count =>
                    <option value={count} key={count}>{count} driver(s)</option>)}
                </select>
                <p className="mt-4 text-neutral-300">{winterIsStandaloneDayTrip ? "Passengers — $350 each" : "Passengers — included"}: <strong>{Math.max(0, Number(guestCount) - driverCount)}</strong></p>
                <p className="mt-3 text-sm text-neutral-400">{winterIsStandaloneDayTrip ? "Standalone Knik pricing applies with no daily expedition fee." : "Knik is included at no additional charge with your multi-day winter expedition."} Hot lunch and glacier exploration are included. Passenger and driver capacity are subject to confirmation.</p>
              </section>
            )}

            {selectedPartnerExperiences.length > 0 && (
              <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
                <h2 className="text-2xl font-bold">Partner Experience Participants</h2>
                <p className="mt-2 text-neutral-400">Choose how many guests will participate in each add-on. We'll arrange their dates with the providers.</p>
                <div className="mt-5 space-y-4">
                  {selectedPartnerExperiences.map((experience) => {
                    const isLodging = ["lodging", "camping", "accommodation"].includes(String(experience.category || "").toLowerCase());
                    const unit = experience.publishedPriceUnit;
                    const participantCount = Math.max(1, Math.min(Number(guestCount), Number(experienceParticipants[experience.id] ?? guestCount)));
                    return (
                    <div key={experience.id} className="rounded-xl border border-white/10 bg-neutral-800 p-4">
                      <div className="font-bold">{experience.name}</div>
                      {isLodging ? (
                        <p className="mt-3 text-sm text-neutral-300">Lodging / overnight stay — availability and the number of nights will be confirmed with the provider. This is not a per-person activity.</p>
                      ) : (
                        <>
                          <label className="mt-3 block text-sm" htmlFor={`participants-${experience.id}`}>Guests participating in this excursion</label>
                          <select id={`participants-${experience.id}`}
                            value={participantCount}
                            onChange={(e) => setExperienceParticipants(current => ({...current, [experience.id]: Number(e.target.value)}))}
                            className="mt-2 w-full max-w-xs rounded-xl border border-white/20 bg-neutral-900 px-4 py-3">
                            {Array.from({length: Number(guestCount)}, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} guest{n === 1 ? "" : "s"}</option>)}
                          </select>
                          <p className="mt-2 text-xs text-neutral-400">
                            {unit === "perPerson" ? "Price estimate updates per participant when a published rate is available."
                              : unit === "perVehicle" ? "Provider prices this excursion per vehicle; guest count is for planning. Vehicle capacity requires confirmation."
                              : unit === "perCharter" ? "Provider prices this excursion per charter; guest count is for planning. Capacity requires confirmation."
                              : "Price pending confirmation — the guest count helps us request the correct quote."}
                          </p>
                        </>
                      )}
                    </div>
                    );
                  })}
                </div>
              </section>
            )}

            {tripSeason === "winter" && (
              <section className="rounded-3xl border border-orange-400/30 bg-orange-500/10 p-6">
                <h2 className="text-2xl font-bold">Your Winter AOE Vacation</h2>
                    {winterIsStandaloneDayTrip ? (
                  <p className="mt-3 text-neutral-200">Standalone winter day trip: no multi-day vacation charge. Choose one guided Knik Glacier adventure or partner excursion. Standalone partner excursions include $350 round-trip transportation for each group of up to four guests.</p>
                ) : (
                  <>
                    <p className="mt-3 text-neutral-200">{winterExpeditionDays} expedition day(s) × ${SEASONAL_RATES.winter.expeditionDay.toLocaleString()} for the first guest + {winterAdditionalGuests} additional guest(s) × ${SEASONAL_RATES.winter.additionalGuestDay.toLocaleString()}/day = ${winterBaseTotal.toLocaleString()}</p>
                    <p className="mt-2 text-sm text-neutral-300">AOE lodging, the expedition Jeep and transportation are included. There is no separate nightly lodging, Jeep rental or airport transfer charge.</p>
                  </>
                )}
                {winterPartnerTransportationTotal > 0 && (
                  <p className="mt-3 text-sm text-orange-200">Partner round-trip transportation: {Math.ceil(Number(guestCount) / 4)} vehicle group(s) × $350 = ${winterPartnerTransportationTotal.toLocaleString()}.</p>
                )}
              </section>
            )}
          </div>

          <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-neutral-950/95 px-4 py-4 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <button type="button" onClick={handleBack} className={secondaryButton}>← Back</button>
              <button type="button" onClick={handleContinue} disabled={!canContinue} className={primaryButton}>Review My Vacation →</button>
            </div>
          </div>
        </main>

) : step === 4 ? (
  <StepTripReview
    arrivalDate={arrivalDate} departureDate={departureDate} guestCount={guestCount}
    tripSeason={tripSeason} expeditionStyle={expeditionStyle}
    experiencePriceItems={experiencePriceItems} totalTripEstimate={totalTripEstimate}
    estimatedDeposit={estimatedDeposit} selectedAirbnbNights={tripSeason === "winter" ? selectedAirbnbNights : 0}
    lodgingCharge={lodgingCharge} transportationCharge={transportationCharge}
    jeepRentalTotal={jeepRentalTotal} billableJeepRentalDays={billableJeepRentalDays}
    selectedExperiences={selectedExperiences} trailLevel={trailLevel} winterExpeditionDays={winterExpeditionDays}
    winterBaseTotal={winterBaseTotal} aoeExtendedStayDiscount={aoeExtendedStayDiscount} needsCustomQuote={needsCustomQuote} dayTripOnly={dayTripOnly} driverCount={driverCount} onBack={handleBack} onContinue={handleContinue}
  />
) : step === 5 ? (
  <StepGuestReview
    arrivalDate={arrivalDate} departureDate={departureDate} guestCount={guestCount}
    tripSeason={tripSeason} expeditionStyle={expeditionStyle}
    experiencePriceItems={experiencePriceItems} totalTripEstimate={totalTripEstimate}
    estimatedDeposit={estimatedDeposit} estimatedBalance={estimatedBalance}
    lodgingCharge={lodgingCharge} selectedAirbnbNights={selectedAirbnbNights}
    jeepRentalTotal={jeepRentalTotal} billableJeepRentalDays={billableJeepRentalDays}
    guestInfo={guestInfo} setGuestInfo={setGuestInfo} winterExpeditionDays={winterExpeditionDays}
    winterBaseTotal={winterBaseTotal} aoeExtendedStayDiscount={aoeExtendedStayDiscount} transportationCharge={transportationCharge} onBack={handleBack}
    selectedExperiences={selectedExperiences} experienceParticipants={experienceParticipants}
    driverCount={driverCount} customerRigs={customerRigs}
    hasUnpricedExperiences={hasUnpricedExperiences}
    trailLevel={trailLevel}
    hasSchedulingConflict={usedAdventureDays > availableAdventureDays}
    needsCustomQuote={needsCustomQuote} dayTripOnly={dayTripOnly} selectedPhotographyId={selectedPhotographyId}
  />
) : (
        /* =================================================
            STEPS 1 AND 2
        ================================================= */

        <main className="mx-auto max-w-7xl px-4 pb-32 pt-10">

          {/* Progress Indicator */}

          <div className="mb-10">

            <div className="flex items-center justify-between text-sm font-semibold">

              <span
                className={
                  step === 1
                    ? "text-orange-400"
                    : "text-neutral-400"
                }
              >
                1. Dates & Guests
              </span>

              <span
                className={
                  step === 2
                    ? "text-orange-400"
                    : "text-neutral-400"
                }
              >
                2. Adventure
              </span>

              <span className="text-neutral-400">
                3. Customize
              </span>

            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-800">

              <div
                className="h-full rounded-full bg-orange-500 transition-all duration-300"
                style={{
                  width: `${(step / 5) * 100}%`,
                }}
              />

            </div>

          </div>

          {/* =================================================
              STEP 1 — DATES & GUESTS
          ================================================= */}

          {step === 1 && (

            <div className="mx-auto max-w-4xl">

              <div className="mb-10 text-center">

                <div className="text-sm font-bold uppercase tracking-widest text-orange-400">
                  Step 1 — Your Alaska Vacation
                </div>

                <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">
                  What Kind of Alaska Experience Are You Planning?
                </h1>

                <p className="mx-auto mt-4 max-w-2xl text-lg text-neutral-300">
                  {tripTypeSelected
                    ? (dayTripOnly ? "Choose your group, who wants to drive, and a date. Then we’ll help you plan the right day-trip adventure." : "Great choice! Choose who will drive or ride, then select your dates.")
                    : "Choose a day trip or a multi-day expedition first. We'll show the right calendar and pricing next."}
                </p>
                {!dayTripOnly && requestedExperience && <p className="mx-auto mt-4 max-w-2xl rounded-xl border border-orange-400/40 bg-orange-500/10 p-3 text-sm text-orange-100">
                  Interested in: <strong>{requestedExperience.name}</strong>. {requestedExperienceHasPrice
                    ? requestedExperience.priceUnitLabel === "UTV" && arrivalDate && departureDate &&
                      !experienceAvailableDuringTrip(requestedExperience, arrivalDate, departureDate)
                        ? "This tour is outside the season for your dates. Look for the matching seasonal option in the next step."
                        : selectedExperiences.includes(requestedExperienceId)
                          ? "This experience is selected for your trip, subject to your travel dates and provider confirmation."
                          : "If it matches your dates, you can add this experience in the next step."
                    : "Its price has not been finalized. You can plan your trip, but this activity cannot be charged until its price is approved."}
                </p>}

              </div>

              <div className="rounded-3xl border border-white/10 bg-neutral-900 p-6 md:p-10">

                <div className="mb-7">
                  <h2 className="mb-3 text-lg font-extrabold">1. Choose Your Adventure Type</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    <button type="button" aria-pressed={tripTypeSelected && dayTripOnly}
                      onClick={() => chooseBookingType(true)}
                      className={`rounded-2xl border p-5 text-left transition ${tripTypeSelected && dayTripOnly ? "border-orange-400 bg-orange-500/15 ring-2 ring-orange-500/30" : "border-white/20 bg-neutral-800 hover:border-orange-400"}`}>
                      <span className="block text-lg font-extrabold">Day Trip</span>
                      <span className="mt-2 block text-sm text-neutral-300">A single-day guided Alaska adventure, available in summer or winter. No overnight stay.</span>
                      <span className="mt-3 block text-xs font-bold text-white">{tripTypeSelected && dayTripOnly ? "✓ Selected" : "Select day trip →"}</span>
                    </button>
                    <button type="button" aria-pressed={tripTypeSelected && !dayTripOnly}
                      onClick={() => chooseBookingType(false)}
                      className={`rounded-2xl border p-5 text-left transition ${tripTypeSelected && !dayTripOnly ? "border-orange-400 bg-orange-500/15 ring-2 ring-orange-500/30" : "border-white/20 bg-neutral-800 hover:border-orange-400"}`}>
                      <span className="block text-lg font-extrabold">Multi-Day Trip</span>
                      <span className="mt-2 block text-sm text-neutral-300">Jeep adventures, overnight stays and optional excursions, customized around your dates</span>
                      <span className="mt-3 block text-xs font-bold text-white">{tripTypeSelected && !dayTripOnly ? "✓ Selected" : "Build a multi-day trip →"}</span>
                    </button>
                  </div>
                </div>
                {tripTypeSelected && (
                  <>
                    <h2 className="mb-3 text-lg font-extrabold">2. Choose Your Group & Seats</h2>
                {/* Guests */}

                <div className="mt-8">

                  <label className="mb-3 block font-semibold">
                    Total Guests (drivers + passengers)
                  </label>

                  <div className="flex max-w-xs items-center gap-4">

                    <button
                      type="button"
                      onClick={() =>
                        setGuestCount((value) => {
                          const next = Math.max(1, Number(value) - 1);
                          setDriverCount(current => Math.min(current, next));
                          return next;
                        })
                      }
                      disabled={Number(guestCount) <= 1}
                      className="h-12 w-12 rounded-xl border border-white/20 bg-neutral-800 text-2xl font-bold hover:bg-neutral-700 disabled:opacity-40"
                    >
                      −
                    </button>

                    <div className="flex-1 text-center text-3xl font-bold">
                      {guestCount}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setGuestCount((value) =>
                          Math.min(30, Number(value) + 1)
                        )
                      }
                      disabled={Number(guestCount) >= 30}
                      className="h-12 w-12 rounded-xl border border-white/20 bg-neutral-800 text-2xl font-bold hover:bg-neutral-700 disabled:opacity-40"
                    >
                      +
                    </button>

                  </div>

                </div>

                    <div className="mb-7 rounded-2xl border border-orange-400/30 bg-orange-500/10 p-5">
                      <h3 className="font-extrabold text-white">Who would like to drive?</h3>
                      <p className="mt-2 text-sm text-neutral-300">Choose how many guests would like to drive an AOE Jeep. These driver/passenger seat rates apply only to AOE Jeep day trips. Partner tours use their own prices, and AOE round-trip transportation is $350 for each group of up to four guests.</p>
                      <div className="mt-5 flex flex-wrap items-center gap-4">
                        <label htmlFor="early-drivers" className="font-semibold">Guests who want to drive</label>
                        <select id="early-drivers" value={Math.min(driverCount, Number(guestCount), 2)}
                          onChange={event => setDriverCount(Number(event.target.value))}
                          className="rounded-xl border border-orange-400/40 bg-neutral-900 px-4 py-3 font-bold text-white">
                          {Array.from({ length: Math.min(2, Number(guestCount)) + 1 }, (_, i) => <option key={i} value={i}>{i} {i === 1 ? "driver" : "drivers"}</option>)}
                        </select>
                        <span className="text-sm text-neutral-200">Guests riding: <strong>{Math.max(0, Number(guestCount) - driverCount)}</strong></span>
                      </div>
                      {dayTripOnly && tripSeason === "winter" && hasKnik && KNIK_DAY_TRIP_MONTHS.includes(arrival?.getUTCMonth() + 1) && (
                        <div className="mt-4 rounded-xl border border-white/15 bg-black/25 p-3">
                          <p className="text-xs font-bold uppercase tracking-wide text-orange-200">Winter Knik Glacier day trip estimate</p>
                          <p className="mt-2 text-xl font-extrabold text-orange-300">{aoeDayTripSeatsValid ? `$${dayTripSeatTotal({ season: "winter", guests: Number(guestCount), drivers: Number(driverCount) }).toLocaleString()}` : "Quote required for a larger group"}</p>
                          <p className="mt-2 text-xs text-neutral-300">$695 per driver · $350 per passenger. For two guests: two passengers $700; one driver and one passenger $1,045.</p>
                        </div>
                      )}
                      {tripSeason === "summer" && dayTripOnly && <p className="mt-3 text-sm text-orange-200">On the next step, choose guided AOE wheeling or a local partner tour. You'll see the price for your selected adventure before checkout.</p>}
                      {tripSeason === "summer" && !dayTripOnly && driverCount !== 1 && <p className="mt-3 text-sm text-orange-200">Standard summer pricing includes one primary AOE driver. More than one requested driver needs a custom quote; no deposit will be taken before confirmation.</p>}
                      {dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") && Number(guestCount) - driverCount > 11 && <p role="alert" className="mt-3 text-sm text-red-300">Maximum 11 passenger seats. Increase drivers (up to 2) or reduce the guest count.</p>}
                    </div>
                    <h2 className="mb-3 text-lg font-extrabold">{dayTripOnly ? "3. Select Your Day-Trip Date" : "3. Select Your Travel Dates"}</h2>
                <div className="grid gap-6 md:grid-cols-2">

                  {import.meta.env.DEV && (
                    <p className="mb-4 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-sm font-semibold text-amber-200 md:col-span-2" role="status">
                      LOCAL PREVIEW ONLY — Google Calendar reservations may not be loaded. You can test the Trip Builder, but selected dates are not confirmed and checkout is disabled.
                    </p>
                  )}
                  <AvailabilityDatePicker label={dayTripOnly ? "Day Trip Date" : "Arrival Date"} value={arrivalDate} minDate={today} today={today} allowedMonths={dayTripOnly ? DAY_TRIP_MONTHS : undefined} blockedDates={blockedDates} loading={availabilityLoading} error={availabilityError} onSelect={(date)=>{setArrivalDate(date);setDepartureDate(dayTripOnly ? date : '');setDateRangeError('');}} />
                  {!dayTripOnly && <AvailabilityDatePicker label="Departure Date" value={departureDate} minDate={arrivalDate ? addDays(parseDate(arrivalDate),getOperatingSeason(arrivalDate)==='winter'?0:1).toISOString().slice(0,10) : today} today={today} blockedDates={blockedDates} loading={availabilityLoading} error={availabilityError} onSelect={(date)=>{
                    if (!arrivalDate) {setDateRangeError('Select an arrival date first.');return;}
                    if (rangeIncludesBlockedDay(arrivalDate,date,blockedDates)) {setDateRangeError('Your selected dates include a booked day. Choose a departure date before the booked day, or choose different arrival dates.');setDepartureDate('');return;}
                    setDateRangeError('');setDepartureDate(date);
                  }} />}
                </div>

                {dayTripOnly && <p className="mt-3 text-xs text-neutral-400">Select a date, then choose one guided adventure. Summer AOE wheeling is offered June–September, winter Knik Glacier November–February, and partner tours according to their own seasons and availability.</p>}
                {dateRangeError && <p role="alert" className="mt-4 text-sm text-red-300">{dateRangeError}</p>}
                {!dayTripOnly && tripSeason === "winter" && nights === 1 && arrivalDate && departureDate && (
                  <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                    An overnight stay with only one night has no adventure days between arrival and departure. Choose at least two nights for a winter expedition, or select Day Trip above for a single-day excursion.
                  </p>
                )}
{/* SUMMER EXPEDITION VEHICLE SELECTION */}

{tripSeason === "summer" && !dayTripOnly && (

  <section className="mt-8 rounded-3xl border border-white/10 bg-neutral-900 p-6">

    <div className="text-xs font-bold uppercase tracking-widest text-orange-400">
      Your Expedition Vehicle
    </div>

    <h2 className="mt-3 text-2xl font-bold">
      Drive One of Our Jeep Gladiators
    </h2>

    <p className="mt-3 text-neutral-300">
      Take the wheel of an expedition-equipped AOE Jeep Gladiator
      while following your experienced guide in a separate vehicle.
      Explore Alaska's backcountry with the freedom to drive,
      without having to bring your own off-road rig.
    </p>

    <button
      type="button"
      onClick={() => setExpeditionStyle("selfDrive")}
      className={`mt-6 w-full rounded-2xl border p-5 text-left transition ${
        expeditionStyle === "selfDrive"
          ? "border-orange-400 bg-orange-500/10"
          : "border-white/20 bg-neutral-800 hover:border-orange-400"
      }`}
    >
      <div className="flex items-center justify-between gap-4">

        <div>
          <div className="text-lg font-bold">
            Drive Our Jeep
          </div>

          <p className="mt-2 text-sm text-neutral-400">
            $1,250 per full expedition day.
            Additional guests are $200 per person, per day.
          </p>
        </div>

        <span className="shrink-0 font-bold text-orange-400">
          {expeditionStyle === "selfDrive" ? "✓ Selected" : "Select"}
        </span>

      </div>
    </button>

    {/* SECONDARY TAG-ALONG OPTION */}

    <div className="mt-6 border-t border-white/10 pt-6">

      <p className="text-sm text-neutral-400">
        Already have an off-road-capable vehicle?
      </p>

      <button
        type="button"
        onClick={() =>
          setExpeditionStyle(
            expeditionStyle === "tagAlong"
              ? "selfDrive"
              : "tagAlong"
          )
        }
        className="mt-2 text-sm font-bold text-orange-400 hover:text-orange-300"
      >
        {expeditionStyle === "tagAlong"
          ? "✓ Bringing My Own Rig — Change to AOE Jeep"
          : "Bringing My Own Rig? View Tag-Along Option →"}
      </button>

      {expeditionStyle === "tagAlong" && (

        <div className="mt-5 rounded-2xl border border-orange-400/30 bg-orange-500/10 p-5">

          <h3 className="text-lg font-bold">
            Guided Tag-Along Expedition
          </h3>

          <p className="mt-2 text-sm text-neutral-300">
            Bring your own capable off-road vehicle and follow
            your AOE guide through Alaska's backcountry.
          </p>

          <p className="mt-3 font-bold text-orange-300">
            $350 per rig, per guided expedition day.
          </p>

          <p className="mt-2 text-xs text-neutral-400">
            Passengers traveling in your own vehicle are included.
            Lodging and airport transportation are not included
            in the tag-along rate.
          </p>

        </div>

      )}

    </div>

  </section>

)}


{/* Driver/passenger counts are chosen for ALL trip types at the top of Step 1. */}


                {/* Information */}

                <div className="mt-8 rounded-2xl border border-orange-400/20 bg-orange-500/10 p-5">

                  <p className="font-semibold text-orange-300">
                    Your vacation dates help us find the right adventures.
                  </p>

                  <p className="mt-2 text-sm leading-6 text-neutral-300">
                    Multi-day summer stays include guided expedition days. For day trips, choose an AOE Jeep adventure or one of our local partners; you'll see the price before booking. You can also request a personalized quote at any time.
                  </p>

                </div>

                {datesValid && guestsValid && (
                  <div className="mt-6 text-center text-sm text-neutral-300">

                    {formatDate(arrivalDate)}
                    {" — "}
                    {formatDate(departureDate)}
                    {" • "}
                    {nights} night{nights !== 1 ? "s" : ""}
                    {" • "}
                    {guestCount} guest
                    {Number(guestCount) !== 1 ? "s" : ""}

                  </div>
                )}
                  </>
                )}

              </div>

            </div>
          )}

                    {/* =================================================
              Step 2 — Add Experiences to Your Expedition
          ================================================= */}

          {step === 2 && (

            <div>

              <div className="mb-10 text-center">

                <div className="text-sm font-bold uppercase tracking-widest text-orange-400">
                  Step 2 — Build Your Alaska Adventure
                </div>

                <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">
                 {dayTripOnly ? "Build Your Day Trip" : "Build Your Expedition"}
                </h1>

                <p className="mx-auto mt-4 max-w-3xl text-lg text-neutral-300">
                  {dayTripOnly
                    ? "Choose ONE adventure for your day: a guided AOE off-road trip or a local partner excursion. You can change your choice before checkout. Pricing is shown after selection."
                    : tripSeason === "winter" && nights > 0
                      ? "Knik Glacier is included as one of your winter expedition days. Add partner excursions for the other days."
                      : "Your guided summer expedition is included with your dates. Choose optional partner activities below."}
                </p>

                <p className="mt-4 text-sm font-semibold text-orange-300">
                  {formatDate(arrivalDate)}
                  {" — "}
                  {formatDate(departureDate)}
                  {" • "}
                  {guestCount} guest
                  {Number(guestCount) !== 1 ? "s" : ""}
                </p>

              </div>

              {/* AVAILABLE ADVENTURE DAYS: separates primary expedition from add-ons */}
<div className="rounded-2xl border border-white/10 bg-neutral-900 p-5">

  <div className="flex flex-wrap items-center justify-between gap-3">

    <div>
      <h3 className="text-lg font-bold">
        Available Adventure Days
      </h3>

      <p className="mt-1 text-sm text-neutral-400">
                    {dayTripOnly
          ? "Choose one guided AOE or partner adventure for this date. Only one experience can be booked for a day trip."
          : tripSeason === "winter" && nights > 0
            ? "Knik Glacier is already included and uses one adventure day. Choose add-on excursions for the remaining days."
            : "Choose optional add-on excursions for the adventure days available on your summer trip."}
      </p>
    </div>

    <div className="text-right">
      <div className="text-2xl font-extrabold text-orange-400">
        {usedAdventureDays} / {availableAdventureDays}
      </div>

      <div className="text-xs text-neutral-400">
        Adventure days scheduled
      </div>
    </div>

  </div>

  {!dayTripOnly && usedAdventureDays >= availableAdventureDays && availableAdventureDays > 0 && (
    <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
      All available adventure days are scheduled. Remove an optional excursion or extend your trip to add another.
    </p>
  )}

</div>


              <section className="mb-8 rounded-3xl border border-orange-400/35 bg-neutral-900/40 p-4 sm:p-6" aria-label="Your expedition inclusions">
                <div className="mb-5">
                  <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                    {dayTripOnly ? "CHOOSE YOUR DAY TRIP" : tripSeason === "winter" && nights > 0 ? "YOUR KNIK GLACIER ADVENTURE" : "YOUR EXPEDITION — ALREADY INCLUDED"}
                  </h2>
                  <p className="mt-2 text-sm text-neutral-300">
                    {dayTripOnly
                      ? "Select guided wheeling in one of our AOE Jeeps, or book a partner experience. With wheeling, we'll discuss your skill level and choose trails together after booking."
                      : tripSeason === "winter" && nights > 0
                        ? "Knik Glacier is included automatically. Select additional excursions below for your remaining adventure days."
                        : "Your guided summer expedition was configured in Step 1. Select optional excursions below."}
                  </p>
                </div>
                {tripSeason === "winter" && nights > 0 ? (
                  <div className="overflow-hidden rounded-2xl border border-orange-400/70 bg-orange-500/10 sm:flex sm:items-center">
                    <div className="relative aspect-video w-full bg-black sm:aspect-square sm:w-56 sm:shrink-0 md:w-64">
                      <img src="/images/knik-winter-package.png" alt="Winter Knik Glacier Jeep expedition" className="h-full w-full object-contain" loading="eager" />
                      <span className="absolute right-2 top-2 rounded-full bg-orange-500 px-3 py-1 text-xs font-extrabold text-black">✓ INCLUDED</span>
                    </div>
                    <div className="p-4 sm:p-6">
                      <h3 className="text-xl font-extrabold text-white">Knik Glacier 4x4 Adventure</h3>
                      <p className="mt-2 text-sm leading-6 text-neutral-300">Already part of your itinerary — no additional charge. Includes a guided Jeep glacier adventure, lodging and transportation as part of your multi-day winter expedition, plus a hot lunch and warm drinks during the glacier visit.</p>
                      <p className="mt-3 text-sm font-semibold text-orange-300">✓ Automatically selected · 1 adventure day · Cannot be removed</p>
                    </div>
                  </div>
                ) : dayTripOnly ? (
                  <div className="space-y-3">
                    {tripSeason === "summer" && (
                      <button type="button" onClick={() => toggleExperience(SUMMER_OFFROAD_DAY_ID)}
                        aria-pressed={selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID)}
                        className={`flex w-full flex-col overflow-hidden rounded-2xl border text-left transition hover:border-orange-300 sm:flex-row ${selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID) ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-900"}`}>
                        <img src="/images/guidedday1.png" alt="Guided Alaska off-road day trip" className="aspect-video w-full bg-black object-contain sm:w-48" loading="lazy" />
                        <span className="flex flex-1 flex-col justify-center p-5">
                          <strong className="text-xl text-white">Guided Summer Jeep Wheeling</strong>
                          <span className="mt-2 text-sm text-neutral-300">Your guide will select a route with you based on experience, desired difficulty, conditions, and safety. Drive an AOE Jeep or ride along.</span>
                          <span className="mt-2 text-sm font-bold text-orange-300">{aoeDayTripSeatsValid ? `$${dayTripSeatTotal({ season: "summer", guests: Number(guestCount), drivers: Number(driverCount) }).toLocaleString()} for your group ($1,000/driver, $600/passenger)` : "Larger group — request a custom quote"} · No overnight stay</span>
                          <span className="mt-3 font-extrabold text-orange-200">{selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID) ? "✓ Selected — Click to remove" : "+ Choose Jeep Wheeling"}</span>
                        </span>
                      </button>
                    )}
                    {tripSeason === "winter" && KNIK_DAY_TRIP_MONTHS.includes(arrival?.getUTCMonth() + 1) && (
                      <button type="button" onClick={() => toggleExperience("winter-knik-glacier")}
                        aria-pressed={hasKnik}
                        className={`flex w-full flex-col overflow-hidden rounded-2xl border text-left transition hover:border-orange-300 sm:flex-row ${hasKnik ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-900"}`}>
                        <img src="/images/knik-winter-package.png" alt="Winter Knik Glacier in an AOE Jeep" className="aspect-video w-full bg-black object-contain sm:w-48" loading="lazy" />
                        <span className="flex flex-1 flex-col justify-center p-5">
                          <strong className="text-xl text-white">Knik Glacier 4x4 Day Trip</strong>
                          <span className="mt-2 text-sm text-neutral-300">Drive an AOE Jeep or ride as a passenger. Includes a hot lunch and warm drinks.</span>
                          <span className="mt-2 text-sm font-bold text-orange-300">{aoeDayTripSeatsValid ? `$${dayTripSeatTotal({ season: "winter", guests: Number(guestCount), drivers: Number(driverCount) }).toLocaleString()} for your group` : "Larger group — request a custom quote"}</span>
                          <span className="mt-3 font-extrabold text-orange-200">{hasKnik ? "✓ Selected — Click to remove" : "+ Choose Knik Glacier"}</span>
                        </span>
                      </button>
                    )}
                    {selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") && (
                      <fieldset className="rounded-2xl border border-orange-400/40 bg-orange-500/10 p-5">
                        <legend className="px-2 text-lg font-extrabold text-orange-200">Choose your preferred trail level</legend>
                        <p className="mt-2 mb-4 text-sm text-neutral-300">This helps your guide choose the right route. Final trails depend on your ability, weather, vehicle access, and safety.</p>
                        <div className="grid gap-3 md:grid-cols-3">
                          {[
                            { level: "1", title: "Level 1 — Scenic", description: "Easy trails, great for first-time drivers and sightseeing." },
                            { level: "2", title: "Level 2 — Intermediate", description: "Moderate terrain and obstacles for drivers with some off-road experience." },
                            { level: "3", title: "Level 3 — Advanced", description: "Challenging terrain for confident, experienced off-road drivers." },
                          ].map(({level,title,description}) => (
                            <label key={level} className={`cursor-pointer rounded-xl border p-4 ${trailLevel === level ? "border-orange-400 bg-orange-500/20" : "border-white/20 bg-neutral-900 hover:border-orange-400/50"}`}>
                              <input type="radio" name="day-trip-trail-level" value={level} checked={trailLevel === level} onChange={() => setTrailLevel(level)} className="mr-2 accent-orange-500" />
                              <strong className="text-sm">{title}</strong>
                              <span className="mt-2 block text-xs leading-5 text-neutral-300">{description}</span>
                            </label>
                          ))}
                        </div>
                        {!trailLevel && <p className="mt-3 text-xs font-semibold text-orange-200">Select a trail level to continue.</p>}
                      </fieldset>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/15 bg-neutral-900/60 p-5">
                    <h3 className="text-lg font-extrabold text-white">✓ Guided Summer Off-Road Expedition — Included</h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-300">Your guided expedition, Jeep where included in your selected driving style, and applicable lodging and transportation are already configured. Choose partner activities below.</p>
                  </div>
                )}
              </section>
              <><div className="mb-5">
                <h2 className="text-2xl font-extrabold text-white sm:text-3xl">{dayTripOnly ? "OR CHOOSE A LOCAL PARTNER EXPERIENCE" : "SELECT YOUR ADD-ON EXCURSIONS"}</h2>
                <p className="mt-1 text-sm text-neutral-400">{dayTripOnly ? "Select one local partner tour instead of wheeling. Partner tour rates are estimated and subject to confirmation." : "Open a category to browse available excursions and add them to your itinerary."}</p>
              </div>
              {/* Both seasons reveal activity, tour type, then matching excursions. */}
              {tripSeason === "summer" ? (
                <SummerAddOnExplorer items={partnerAddOns} renderCard={renderAddOnCard} />
              ) : (
                <WinterAddOnExplorer items={partnerAddOns} renderCard={renderAddOnCard} />
              )}
              {!dayTripOnly && photographyForTrip.length > 0 && (
                <section aria-label="Photography, Proposals and Elopements" className="mt-8 rounded-2xl border border-orange-400/30 bg-neutral-900/70 p-5">
                  <h3 className="text-xl font-extrabold">Photography, Proposals &amp; Elopements</h3>
                  <p className="mt-2 text-sm text-neutral-300">Optional additions to your expedition. These do not use another adventure day or add an unapproved charge. Donna's dates and photography pricing must be confirmed.</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {photographyForTrip.map(item => (
                      <button type="button" key={item.id} onClick={() => setSelectedPhotographyId(current => current === item.id ? "" : item.id)}
                        aria-pressed={selectedPhotographyId === item.id}
                        className={`overflow-hidden rounded-xl border text-left transition hover:border-orange-300 ${selectedPhotographyId === item.id ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-950"}`}>
                        {item.image && <img src={item.image} alt="" loading="lazy" className="h-32 w-full object-cover" />}
                        <span className="block p-4">
                          <strong className="text-white">{item.name}</strong>
                          <span className="mt-2 block text-xs text-neutral-300">{item.description}</span>
                          <span className="mt-3 block text-xs font-semibold text-orange-200">{selectedPhotographyId === item.id ? "✓ Selected — Remove" : "Add — Custom Quote"}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  {selectedPhotographyId && <p className="mt-4 text-xs font-semibold text-orange-200">Photography has been added to your request. Checkout will use a custom quote; no photography charge will be collected automatically.</p>}
                </section>
              )}
              </>
              {/* NO EXPERIENCES AVAILABLE */}

{visibleExperiences.length === 0 && (

                <div className="mt-8 rounded-2xl border border-white/10 bg-neutral-900 p-6 text-center">

                  <h3 className="text-xl font-bold">
                    No experiences available for these dates
                  </h3>

                  <p className="mt-3 text-neutral-300">
                    Try adjusting your travel dates or contact
                    your guide to discuss available options.
                  </p>

                  <a
                    href="/#contact"
                    className="mt-5 inline-block font-bold text-orange-400 hover:text-orange-300"
                  >
                    Talk to Your Guide →
                  </a>

                </div>

              )}

              <p className="mt-8 text-center text-sm text-neutral-400">
                Experiences are subject to seasonal availability.
                Partner activities are confirmed after reservation.
              </p>

            </div>

          )}

        </main>
      )}
        </div>

        {/* RIGHT — SHARED STICKY PRICING SUMMARY */}
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">

         <TripEstimateSidebar
  experiencePriceItems={experiencePriceItems}
  experienceSubtotal={experienceSubtotal}
  hasUnpricedExperiences={hasUnpricedExperiences}
  needsCustomQuote={needsCustomQuote}
  lodgingCharge={lodgingCharge}
  selectedAirbnbNights={tripSeason === "winter" ? selectedAirbnbNights : 0}
  winterNightlyRate={SEASONAL_RATES.winter.airbnbNight}
  transportationCharge={transportationCharge}
  jeepRentalTotal={jeepRentalTotal}
  billableJeepRentalDays={billableJeepRentalDays}
  winterJeepRentalRate={SEASONAL_RATES.winter.jeepRentalDay}
  totalTripEstimate={totalTripEstimate}
  aoeExtendedStayDiscount={aoeExtendedStayDiscount}
  estimatedDeposit={estimatedDeposit}
  estimatedBalance={estimatedBalance}
  isSummerExpedition={isSummerExpedition}
  summerExpeditionDays={summerExpeditionDays}
  summerArrivalTotal={summerArrivalTotal}
  summerGuidedDaysTotal={summerGuidedDaysTotal}
  summerDepartureTotal={summerDepartureTotal}
  summerAdditionalPassengers={summerAdditionalPassengers}
  summerPassengerTotal={summerPassengerTotal}
  expeditionStyle={expeditionStyle}
summerDailyRate={summerDailyRate}
summerIncludedArrival={summerIncludedArrival}
summerIncludedDeparture={summerIncludedDeparture}
guestCount={guestCount}
  winterExpeditionDays={winterExpeditionDays}
  winterBaseTotal={winterBaseTotal}
  winterExpeditionDailyRate={SEASONAL_RATES.winter.expeditionDay}
  winterAdditionalGuests={winterAdditionalGuests}
  winterAdditionalGuestTotal={winterAdditionalGuestTotal}

/>

        </aside>

      </div>
      {/* =================================================
          STICKY CONTINUE BUTTON — STEPS 1 & 2
      ================================================= */}

      {step < 3 && (

        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-neutral-950/95 px-4 py-4 backdrop-blur">

          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">

            <div>

              {step === 2 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className={secondaryButton}
                >
                  ← Back
                </button>
              )}

              {step === 1 && (
                <div className="text-sm text-neutral-400">
                  Step 1 of 5
                </div>
              )}

              {step === 2 && (
                <div className="mt-2 text-sm text-orange-300">
                      {`${selectedExperiences.length} adventure${selectedExperiences.length !== 1 ? "s" : ""} selected`}
                </div>
              )}

            </div>

            <button
              type="button"
              disabled={!canContinue}
              onClick={handleContinue}
              className={primaryButton}
            >
              {step === 1
                ? "See Available Adventures →"
                : "Continue to Build Itinerary →"}
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

/* =====================================================
   STEP 4 — TRIP REVIEW (NO DUPLICATE ADD-ON SELECTION)
===================================================== */
function StepTripReview({arrivalDate, departureDate, guestCount, tripSeason,
  expeditionStyle, experiencePriceItems, totalTripEstimate, estimatedDeposit,
  selectedAirbnbNights, lodgingCharge, transportationCharge,
  jeepRentalTotal, billableJeepRentalDays, winterExpeditionDays, winterBaseTotal, aoeExtendedStayDiscount, needsCustomQuote, dayTripOnly, driverCount, trailLevel, onBack, onContinue}) {
  return (
    <main className="w-full min-w-0 px-4 pb-32 pt-10">
      <div className="mb-8 text-center">
        <div className="text-sm font-bold uppercase tracking-widest text-orange-400">Step 4 — Review Your Vacation</div>
        <h1 className="mt-3 text-4xl font-extrabold">Your Alaska Adventure</h1>
        <p className="mt-3 text-neutral-400">Review what you've selected. AOE will arrange the daily itinerary.</p>
      </div>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
          <h2 className="text-2xl font-bold">Reservation Overview</h2>
          <div className="mt-4 space-y-2 text-neutral-300">
            <p>Arrival: {formatDate(arrivalDate)}</p>
            <p>Departure: {formatDate(departureDate)}</p>
            <p>Travelers: {guestCount}</p>
            <p>Booking type: {dayTripOnly ? "Guided day trip" : tripSeason === "summer" ? "Multi-day guided expedition" : "Winter adventures"}</p>
            <p>Guests who want to drive: {driverCount}; guests riding: {guestCount - driverCount}</p>
            {dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") && <p>Preferred trail difficulty: Level {trailLevel || "Not chosen"}</p>}
            {tripSeason === "summer" && <p>Vehicle: {expeditionStyle === "tagAlong" ? "Bring your own rig" : expeditionStyle === "rideAlong" ? "Ride with guide" : "Drive an AOE Jeep"}</p>}
          </div>
        </section>
        <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
          <h2 className="text-2xl font-bold">Experiences & Services</h2>
          {experiencePriceItems.length === 0 ? <p className="mt-4 text-neutral-400">No additional experiences selected.</p> : (
            <div className="mt-4 space-y-3">
              {experiencePriceItems.map(item => (
                <div key={item.id} className="flex justify-between gap-4 border-b border-white/10 pb-3 text-sm">
                  <span>{item.name}<span className="block text-neutral-400">{item.label}</span></span>
                  <strong>{item.price > 0 ? `$${item.price.toLocaleString()}` : item.label.startsWith("Included") ? "Included" : "TBD"}</strong>
                </div>
              ))}
            </div>
          )}
          {tripSeason === "summer" && !dayTripOnly && <p className="mt-4 text-sm text-neutral-300">Expedition guiding and standard AOE lodging/camping are included with the full AOE Jeep expedition; tag-along lodging is not included.</p>}
          {tripSeason === "summer" && dayTripOnly && <p className="mt-4 text-sm text-orange-200">Your selected one-day adventure uses the published day or partner rate. For AOE wheeling, your guide will discuss the route and skill level with you. Lodging is not included.</p>}
          {tripSeason === "winter" && (
  <div className="mt-4 space-y-2 text-sm text-neutral-300">

    {winterBaseTotal > 0 && (
      <p>
        AOE Winter Expedition: {winterExpeditionDays} day(s) ×
        ($600 first guest + $300 per additional guest)
        = ${winterBaseTotal.toLocaleString()}
      </p>
    )}

    {winterBaseTotal > 0 && (
      <p>
        Jeep use, Airbnb lodging, and transportation are included
        in your winter expedition rate.
      </p>
    )}


  </div>
)}
          {transportationCharge > 0 && <div className="mt-4 rounded-xl border border-orange-400/25 bg-orange-500/5 p-4 text-sm text-neutral-200">
            <p><strong>Round-Trip Partner Transportation: ${transportationCharge.toLocaleString()}</strong></p>
            <p className="mt-2 text-xs text-neutral-400">Pickup, transportation to the partner excursion, and drop-off: $350 per group of up to four guests. No separate fee on AOE Jeep trips or multi-day expeditions.</p>
          </div>}
          <p className="mt-4 text-sm text-neutral-400">Partner activities are requested and confirmed with the individual providers. AOE will coordinate dates, driving time and logistics.</p>
        </section>
        <section className="rounded-3xl border border-orange-400/30 bg-orange-500/10 p-6">
          <h2 className="text-xl font-bold">Estimated Trip Cost</h2>
          <div className="mt-3 text-3xl font-extrabold text-orange-300">{needsCustomQuote ? "Pricing available by custom quote" : `$${totalTripEstimate.toLocaleString()}`}</div>
          <p className="mt-2 text-sm text-neutral-300">{needsCustomQuote ? "No payment is collected when you submit your quote request." : `Estimated payment due now: $${estimatedDeposit.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}`}</p>
          <p className="mt-2 text-xs text-neutral-400">Quote uses listed excursion prices and any extended-stay savings. Partner activities are subject to confirmation; a lower final price reduces the remaining balance.</p>
        </section>
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-neutral-950/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>
          <button type="button" onClick={onContinue} className={primaryButton}>Continue to Guest Details →</button>
        </div>
      </div>
    </main>
  );
}

/* =====================================================
   STEP 5 — GUEST INFORMATION
   Checkout held pending API and webhook verification.
===================================================== */
function StepGuestReview({arrivalDate, departureDate, guestCount, tripSeason,
  expeditionStyle, experiencePriceItems, totalTripEstimate, estimatedDeposit,
  estimatedBalance, lodgingCharge, selectedAirbnbNights,
  jeepRentalTotal, billableJeepRentalDays, winterExpeditionDays, winterBaseTotal,
  aoeExtendedStayDiscount, transportationCharge, guestInfo, setGuestInfo, onBack,
  selectedExperiences, experienceParticipants, driverCount, customerRigs, trailLevel,
  hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly, selectedPhotographyId}) {
  const [checkoutLoading,setCheckoutLoading] = useState(false);
  const [checkoutError,setCheckoutError] = useState("");
  const [inquirySent,setInquirySent] = useState(false);
  async function handleCheckout() {
    if (needsCustomQuote) {
      setCheckoutError("");
      if (!contactValid) { setCheckoutError(`Missing guest information: ${missingGuestFields.join("; ")}`); return; }
      if (hasSchedulingConflict) { setCheckoutError("Please review your requested adventure days."); return; }
      setCheckoutLoading(true);
      try {
        const guestNames = [guestInfo.name, ...extraGuests.map(g => g.name)].join(", ");
        const response = await fetch("/api/quote", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({form:{name:guestInfo.name,email:guestInfo.email,phone:guestInfo.phone,
            dates:`${arrivalDate} to ${departureDate}`,
            message:`Booking request: ${dayTripOnly ? "Day trip with an unpriced partner tour" : "Summer expedition with custom driver arrangement"}\nPreferred trail difficulty: ${dayTripOnly ? `Level ${trailLevel || "Not selected"}` : "Not applicable"}\nGuests: ${guestCount} (${driverCount} would like to drive; ${guestCount - driverCount} riding)\nNames: ${guestNames}\nDriving style: ${expeditionStyle}\nRequested experiences: ${selectedExperiences.join(", ") || "AOE guided off-road trip"}\nPhotography / elopement: ${photographyAddOns.find(p => p.id === selectedPhotographyId)?.name || "Not selected"} (quote pending)\nMailing address: ${guestInfo.address || "Not supplied"}\nNotes: ${guestInfo.notes || "None"}`,
            source:"Trip Builder — custom quote request"}})
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Unable to send your trip request.");
        setInquirySent(true);
      } catch (error) { setCheckoutError(error.message || "Unable to send your request."); }
      finally { setCheckoutLoading(false); }
      return;
    }
    if (import.meta.env.DEV) {
      setCheckoutError('Local preview only: checkout is disabled. Test paid reservations on a verified deployment.');
      return;
    }
    setCheckoutError("");
    if (hasSchedulingConflict) {
      setCheckoutError("Your selected activities exceed the available adventure days. Adjust the itinerary before checkout.");
      return;
    }
    if (!contactValid) {
      setCheckoutError(`Missing guest information: ${missingGuestFields.join("; ")}`); return;
    }
    setCheckoutLoading(true);
    try {
      const response = await fetch("/api/create-checkout-session",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({bookingType:"unified",booking:{arrivalDate,departureDate,
          guestCount,expeditionStyle,driverCount,customerRigs,trailLevel,
          selectedExperiences,experienceParticipants,guestInfo}})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout could not be started.");
      if (!data.url) throw new Error("Missing Stripe checkout URL.");
      window.dispatchEvent(new Event("aoe:checkout-redirect"));
      window.location.assign(data.url);
    } catch(error) { setCheckoutError(error.message || "Unable to start checkout.");setCheckoutLoading(false); }
  }
  const fieldStyle = "mt-2 w-full rounded-xl border border-white/20 bg-neutral-800 px-4 py-3 text-white outline-none focus:border-orange-400";
  const updateField = (field, value) => setGuestInfo(current => ({...current, [field]: value}));
  const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  const extraGuests = Array.from({ length: Math.max(0, guestCount - 1) }, (_, i) => guestInfo.additionalGuests?.[i] || {});
  const setExtraGuest = (index, field, value) => setGuestInfo(current => {
    const additionalGuests = [...(current.additionalGuests || [])];
    additionalGuests[index] = { ...(additionalGuests[index] || {}), [field]: value };
    return { ...current, additionalGuests };
  });
  const missingGuestFields = [
    ...(!guestInfo.name?.trim() ? ["Primary guest: full name"] : []),
    ...(!validEmail(guestInfo.email) ? ["Primary guest: valid email address"] : []),
    ...(!guestInfo.phone?.trim() ? ["Primary guest: phone number"] : []),
    ...(!guestInfo.address?.trim() ? ["Primary guest: mailing address"] : []),
    ...extraGuests.flatMap((g, index) => [
      ...(!g.name?.trim() ? [`Additional guest ${index + 2}: full name`] : []),
      ...(!validEmail(g.email) ? [`Additional guest ${index + 2}: valid email address`] : []),
      ...(!g.phone?.trim() ? [`Additional guest ${index + 2}: phone number`] : []),
    ]),
  ];
  const contactValid = missingGuestFields.length === 0;
  return (
    <main className="w-full min-w-0 px-4 pb-32 pt-10">
      <div className="mb-8 text-center">
        <div className="text-sm font-bold uppercase tracking-widest text-orange-400">Step 5 — Guest Details & Reservation</div>
        <h1 className="mt-3 text-4xl font-extrabold">Ready for Alaska?</h1>
        <p className="mt-3 text-neutral-300">{needsCustomQuote ? "Your selected arrangement or unpriced excursion requires a custom quote. No payment will be collected with this inquiry." : "Enter your contact information, review your adventure, and reserve securely. AOE wheeling routes are planned with your guide; partner bookings require provider confirmation."}</p>
      </div>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
          <h2 className="text-2xl font-bold">Primary Guest</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold">Full name<input type="text" autoComplete="name" value={guestInfo.name} onChange={e=>updateField("name",e.target.value)} className={fieldStyle}/></label>
            <label className="text-sm font-semibold">Email address<input type="email" autoComplete="email" value={guestInfo.email} onChange={e=>updateField("email",e.target.value)} className={fieldStyle}/></label>
            <label className="text-sm font-semibold">Phone number<input type="tel" autoComplete="tel" value={guestInfo.phone} onChange={e=>updateField("phone",e.target.value)} className={fieldStyle}/></label>
            <label className="text-sm font-semibold sm:col-span-2">Mailing address<input type="text" autoComplete="street-address" value={guestInfo.address || ""} onChange={e=>updateField("address",e.target.value)} className={fieldStyle} placeholder="Street, city, state, ZIP"/></label>
          </div>
        </section>
        {extraGuests.map((guest, index) => (
          <section key={index} className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
            <h2 className="text-2xl font-bold">Additional Guest {index + 2}</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">Full name<input type="text" value={guest.name || ""} onChange={e=>setExtraGuest(index,"name",e.target.value)} className={fieldStyle}/></label>
              <label className="text-sm font-semibold">Email address<input type="email" value={guest.email || ""} onChange={e=>setExtraGuest(index,"email",e.target.value)} className={fieldStyle}/></label>
              <label className="text-sm font-semibold">Phone number<input type="tel" value={guest.phone || ""} onChange={e=>setExtraGuest(index,"phone",e.target.value)} className={fieldStyle}/></label>
            </div>
          </section>
        ))}
        <section className="rounded-3xl border border-white/10 bg-neutral-900 p-6">
          <label className="text-lg font-bold">Please leave any comments to make your expedition perfect.<textarea rows={4} value={guestInfo.notes || ""} onChange={e=>updateField("notes",e.target.value)} className={fieldStyle}/></label>
        </section>
        <section className="rounded-3xl border border-orange-400/30 bg-orange-500/10 p-6">
          <h2 className="text-xl font-bold">Reservation Summary</h2>
          <p className="mt-3 text-sm text-neutral-300">{formatDate(arrivalDate)}{arrivalDate === departureDate ? "" : ` – ${formatDate(departureDate)}`} · {guestCount} guest(s) · {dayTripOnly ? "Day trip" : tripSeason === "summer" ? "Summer expedition" : "Winter adventure"}{dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") ? ` · ${driverCount} driver(s), ${guestCount - driverCount} passenger(s) · Level ${trailLevel || "not selected"}` : !dayTripOnly ? ` · ${driverCount} requested driver(s), ${guestCount - driverCount} passengers` : " · Partner activity"}</p>
          <div className="mt-4 space-y-2">{experiencePriceItems.map(item=><div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.name}</span><span>{item.price > 0 ? `$${item.price.toLocaleString()}` : item.label.startsWith("Included") ? "Included" : "TBD"}</span></div>)}</div>
          {tripSeason === "winter" && !dayTripOnly && (
            <div className="mt-4 space-y-2 text-sm text-neutral-300">
              {winterBaseTotal > 0 && <p>AOE winter: {winterExpeditionDays} day(s) × ($600 first guest + $300 per additional guest) = ${winterBaseTotal.toLocaleString()}</p>}
              <p>AOE Jeep + Airbnb lodging: included with multi-day winter expedition</p>
            </div>
          )}
          {needsCustomQuote ? <p className="mt-4 border-t border-white/10 pt-4 text-lg font-bold text-orange-300">Pricing to be confirmed by your guide — no payment due with this inquiry.</p> : <>
            <div className="mt-4 border-t border-white/10 pt-4 text-2xl font-bold text-orange-300">Estimated total{hasUnpricedExperiences ? " (excluding TBD excursions)" : ""}: ${totalTripEstimate.toLocaleString()}</div>
            <p className="mt-2 text-sm text-neutral-300">Estimated payment due now: ${estimatedDeposit.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</p>
            <p className="mt-1 text-sm text-neutral-400">Estimated balance: ${estimatedBalance.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</p>
          </>}
        </section>
        <section className="rounded-3xl border border-amber-400/30 bg-amber-500/10 p-6">
          <h2 className="font-bold text-amber-300">{needsCustomQuote ? "Request Your Custom Trip Quote" : "Secure Reservation Checkout"}</h2>
          <p className="mt-2 text-sm text-neutral-300">{needsCustomQuote ? "Submitting this request does not book or hold dates. We will review your preferences and reply with an itinerary and price before you make a payment." : "Your final total will be recalculated by our server before Stripe checkout. Availability and partner schedules are subject to confirmation."}</p>
          {hasUnpricedExperiences && <p role="status" className="mt-3 rounded-xl border border-orange-400/40 bg-orange-500/10 p-4 text-sm text-orange-100"><strong>TBD excursion pricing:</strong> You can reserve your expedition today. Excursions marked TBD are not included in the total or deposit shown. Your guide will confirm their pricing and availability while building your itinerary with you. Any agreed additional charges will be reflected in your remaining balance; you will be notified before any change is finalized. No additional payment will be collected automatically.</p>}
          {hasSchedulingConflict && <p role="status" className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-200">Your selected excursions exceed the available adventure days. Please adjust your selections before reserving.</p>}
          {inquirySent ? (
            <p role="status" className="mt-5 rounded-xl border border-green-400/40 bg-green-900/20 p-4 font-semibold text-green-200">Your custom trip request was sent. We’ll reply with next steps and pricing. No payment was collected.</p>
          ) : (
            <button type="button" onClick={handleCheckout} disabled={checkoutLoading || (import.meta.env.DEV && !needsCustomQuote) || hasSchedulingConflict} className={`${primaryButton} mt-5 w-full`}>
              {hasSchedulingConflict ? "Review Adventure Days" : checkoutLoading ? "Sending Your Request..." : needsCustomQuote ? "Request Custom Quote →" : import.meta.env.DEV ? "Checkout Disabled — Local Preview" : "Reserve Your Adventure →"}
            </button>
          )}
          {checkoutError && <p role="alert" className="mt-3 text-sm text-red-300">{checkoutError}</p>}
          {!contactValid && <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200" role="status">
            <p className="font-semibold">Complete these fields to continue:</p>
            <ul className="mt-2 list-inside list-disc">{missingGuestFields.map(field => <li key={field}>{field}</li>)}</ul>
          </div>}
        </section>
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-neutral-950/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>
          <span className="text-sm font-semibold text-orange-300">Step 5 of 5</span>
        </div>
      </div>
    </main>
  );
}
