// AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V2
// AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V1
// AOE_STEP_ONE_SIMPLE_SEATS_V1
// AOE_PHOTO_DEPOSIT_V1 — local-only safe patch.
import ExperienceDetailsModal from "../components/ExperienceDetailsModal";
import ExcursionListingCard from "../components/ExcursionListingCard";
import SummerAddOnExplorer from "../components/SummerAddOnExplorer";
import WinterAddOnExplorer from "../components/WinterAddOnExplorer";
import SimpleCategoryExplorer from "../components/SimpleCategoryExplorer";
import GuidedAddOnFlow from "../components/GuidedAddOnFlow";
import TripQuoteModal from "../components/TripQuoteModal";
import { photographyAddOns } from "../data/photographyChoices.js";
import { useState, useEffect, useRef } from "react";
import { partnerExperienceTotalCents, extendedStayDiscountRate } from "../data/bookingPricing.mjs";
import { dayTripSeatTotal, partnerDayTripPrice, partnerDayTripTransport, DAY_TRIP_DRIVER_RATES, DAY_TRIP_PASSENGER_RATES } from "../data/dayTripPricing.mjs";
import { expeditionPackages } from "../data/packages.js";
import { useSearchParams } from "react-router-dom";
import { readCampaign } from "../data/leadCapture.mjs";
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

const resetTripButtonStyle = "rounded-xl border border-red-400/40 bg-red-500/5 px-4 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/15";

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
// Step 3 is a planning preview. Excursion dates are assigned provisionally;
// the guide confirms the actual order with each provider after booking.
function buildBaselineItinerary({ arrivalDate, departureDate, dayTripOnly, tripSeason,
  hasKnik, selectedExperiences, selectedPartnerExperiences, expeditionStyle }) {
  const first = parseDate(arrivalDate);
  const last = parseDate(departureDate);
  if (!first || !last || last < first) return [];
  const dayCount = Math.min(367, Math.round((last.getTime() - first.getTime()) / 86400000) + 1);
  const days = [];
  const lodging = tripSeason === "winter"
    ? "AOE Airbnb lodging included"
    : expeditionStyle === "tagAlong"
      ? "Lodging arranged separately (not included with tag-along)"
      : "AOE lodging or camping included; overnight locations coordinated with your guide";

  for (let index = 0; index < dayCount; index += 1) {
    const date = addDays(first, index).toISOString().slice(0, 10);
    const overnight = !dayTripOnly && index < dayCount - 1 ? lodging : null;
    let title = "";
    let description = "";
    let type = "wheeling";

    if (dayTripOnly) {
      const selectedPartner = selectedPartnerExperiences[0];
      const isKnik = selectedExperiences.includes("winter-knik-glacier");
      const isSummerWheeling = selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID);
      if (isKnik) {
        type = "knik";
        title = "Knik Glacier Jeep Expedition";
        description = "Join us for a 6–8-hour guided 4x4 adventure to Knik Glacier. Drive one of our expedition-ready Jeeps or ride as a passenger. From Anchorage, allow approximately 45 minutes of travel each way to and from the trailhead. From the trailhead, expect about one hour of off-road driving each way to the glacier lake, plus approximately an hour and a half exploring the frozen lake and walking among the icebergs, as conditions allow. We can stop along the way to pick up food and drinks if needed. Food and drinks are not included in this day trip.";
      } else if (isSummerWheeling) {
        title = "Guided Alaska Jeep Wheeling";
        description = "Drive or ride in an AOE Jeep. Your guide plans scenic trails, off-road terrain and photo stops around your group and the conditions.";
      } else if (selectedPartner) {
        type = "excursion";
        title = selectedPartner.name;
        description = "Enjoy your selected partner excursion. AOE will coordinate transportation and meeting details; availability and timing are confirmed with the provider. Off-road wheeling is not included in a standalone partner day trip.";
      } else {
        title = "Your Selected Day Trip";
        description = "Choose your day-trip activity in Step 2 to complete the itinerary.";
      }
    } else if (index === 0) {
      type = "arrival";
      title = "Arrival & Settle In";
      description = expeditionStyle === "tagAlong" && tripSeason === "summer"
        ? "Arrive in Alaska, meet your guide and review your route. Arrange your own overnight accommodations for the tag-along expedition."
        : "Arrive in Alaska, meet your guide, get oriented with the expedition and settle into your lodging. Airport pickup is included where provided in your trip package.";
    } else if (index === dayCount - 1) {
      type = "departure";
      title = "Departure Day";
      description = expeditionStyle === "tagAlong" && tripSeason === "summer"
        ? "Wrap up your adventure and head home. Airport transfers are not included with the tag-along option."
        : "Check out, pack up and travel home. Your guide will coordinate any included airport drop-off.";
    } else {
      const adventureIndex = index - 1;
      const hasWinterKnikDay = tripSeason === "winter" && hasKnik;
      if (hasWinterKnikDay && adventureIndex === 0) {
        type = "knik";
        title = "Knik Glacier 4x4 Adventure";
        description = "Explore Alaska's backcountry by Jeep on the guided off-road route toward Knik Glacier. Glacier-area stops, a hot lunch and warm drinks are included when conditions permit.";
      } else {
        const partnerIndex = adventureIndex - (hasWinterKnikDay ? 1 : 0);
        const selectedPartner = selectedPartnerExperiences[partnerIndex];
        if (selectedPartner) {
          type = "excursion";
          title = selectedPartner.name;
          description = "Your selected add-on experience with a local partner. We plan scenic travel between stops and guided Jeep wheeling along the way when routing, weather and the excursion schedule allow.";
        } else {
          title = "Guided Jeep Wheeling & Exploring";
          description = "Head into Alaska's backcountry with your guide. Enjoy off-road trails, scenic stops and exploring along the way, with routes chosen for your group and conditions.";
        }
      }
    }
    days.push({ date, dayNumber: index + 1, title, description, type, overnight });
  }
  return days;
}

function StepThreeItinerary({ arrivalDate, departureDate, guestCount, driverCount,
  tripSeason, dayTripOnly, expeditionStyle, hasKnik, selectedExperiences,
  selectedPartnerExperiences, experienceParticipants, setExperienceParticipants,
  selectedPhotographyId, onBack, onReset, onContinue, canContinue }) {
  const days = buildBaselineItinerary({ arrivalDate, departureDate, dayTripOnly,
    tripSeason, hasKnik, selectedExperiences, selectedPartnerExperiences, expeditionStyle });
  const photography = photographyAddOns.find(item => item.id === selectedPhotographyId);
  const passengerCount = Math.max(0, Number(guestCount) - Number(driverCount));
  const lodgingSummary = dayTripOnly
    ? "No overnight stay on a single-day trip"
    : tripSeason === "winter"
      ? "Airbnb lodging included with your multi-day winter expedition"
      : expeditionStyle === "tagAlong"
        ? "Lodging not included with your own-rig tag-along trip"
        : "AOE lodging or camping included with your expedition";

  return (
    <main className="w-full min-w-0 px-4 pb-32 pt-10">
      <div className="mb-8 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-orange-400">Step 3 — Your Itinerary</p>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Your Alaska Adventure, Day by Day</h1>
        <p className="mx-auto mt-3 max-w-3xl text-neutral-300">
          Here's a starting itinerary built from your travel dates and selected experiences. We'll take care of the planning so you can enjoy the adventure.
        </p>
        <p className="mt-3 text-sm font-semibold text-orange-200">
          {formatDate(arrivalDate)}{arrivalDate !== departureDate ? ` – ${formatDate(departureDate)}` : ""} · {guestCount} {Number(guestCount) === 1 ? "guest" : "guests"} · {driverCount} {Number(driverCount) === 1 ? "driver" : "drivers"} · {passengerCount} {passengerCount === 1 ? "passenger" : "passengers"}
        </p>
      </div>

      <section aria-label="What's included in your plan" className="mb-6 rounded-2xl border border-orange-400/30 bg-orange-500/10 p-5 sm:p-6">
        <h2 className="text-lg font-extrabold text-white">Your trip at a glance</h2>
        <div className="mt-3 grid gap-3 text-sm text-neutral-200 sm:grid-cols-2">
          <p><strong className="text-white">Overnight stays:</strong> {lodgingSummary}</p>
          <p><strong className="text-white">Wheeling:</strong> {dayTripOnly && selectedPartnerExperiences.length ? "Not included with a standalone partner tour" : "Guided Jeep trails and backcountry exploration planned around your adventures"}</p>
          {!dayTripOnly && tripSeason === "winter" && hasKnik && <p><strong className="text-white">Knik Glacier:</strong> Included winter Jeep expedition with lunch and warm drinks</p>}
          {selectedPartnerExperiences.length > 0 && <p><strong className="text-white">Additional excursions:</strong> {selectedPartnerExperiences.map(item => item.name).join(" · ")}</p>}
          {photography && <p><strong className="text-white">Photography:</strong> {photography.name} · $500 reservation deposit; timing and coverage coordinated after booking</p>}
        </div>
      </section>

      <section aria-label="Your suggested day-by-day itinerary" className="space-y-3">
        {days.map(day => (
          <article key={day.date} className={`overflow-hidden rounded-2xl border bg-neutral-900/85 ${day.type === "knik" ? "border-orange-400/50" : "border-white/15"}`}>
            <div className="flex items-start gap-4 p-4 sm:gap-5 sm:p-5">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-orange-400/30 bg-orange-500/10 text-orange-200">
                <span className="text-[10px] font-bold uppercase">Day</span>
                <span className="text-xl font-extrabold leading-none">{day.dayNumber}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-orange-300">{formatDate(day.date)}</p>
                <h3 className="mt-1 text-lg font-extrabold text-white sm:text-xl">{day.title}</h3>
                <p className="mt-2 text-sm leading-6 text-neutral-300">{day.description}</p>
                {day.overnight && <p className="mt-3 border-t border-white/10 pt-3 text-xs font-semibold text-neutral-300">Overnight: {day.overnight}</p>}
              </div>
            </div>
          </article>
        ))}
      </section>

      <p className="mt-5 rounded-xl border border-white/15 bg-neutral-900/60 p-4 text-sm leading-6 text-neutral-300">
        <strong className="text-white">Your itinerary is flexible.</strong> These are suggested days, not confirmed partner reservations or guaranteed routes. Your guide will confirm the final excursion order, lodging arrangements, trail access and travel times based on availability, weather and conditions.
      </p>

      {selectedPartnerExperiences.length > 0 && (
        <section className="mt-7 rounded-2xl border border-white/15 bg-neutral-900 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Who's joining the excursions?</h2>
          <p className="mt-2 text-sm text-neutral-300">We assume all guests are joining each excursion. If fewer people will participate, update their number below so the estimate can adjust where applicable.</p>
          <div className="mt-5 space-y-4">
            {selectedPartnerExperiences.map(experience => {
              const isLodging = ["lodging", "camping", "accommodation"].includes(String(experience.category || "").toLowerCase());
              const unit = experience.publishedPriceUnit;
              const participantCount = Math.max(1, Math.min(Number(guestCount), Number(experienceParticipants[experience.id] ?? guestCount)));
              return (
                <div key={experience.id} className="rounded-xl border border-white/10 bg-neutral-800 p-4">
                  <h3 className="font-bold text-white">{experience.name}</h3>
                  {isLodging ? (
                    <p className="mt-2 text-sm text-neutral-300">Overnight arrangements and availability will be coordinated with the provider.</p>
                  ) : (
                    <>
                      <label className="mt-3 block text-sm" htmlFor={`participants-${experience.id}`}>Number of guests participating</label>
                      <select id={`participants-${experience.id}`} value={participantCount}
                        onChange={event => setExperienceParticipants(current => ({...current, [experience.id]: Number(event.target.value)}))}
                        className="mt-2 w-full max-w-xs rounded-xl border border-white/20 bg-neutral-900 px-4 py-3 text-white">
                        {Array.from({length:Number(guestCount)},(_,index)=>index+1).map(count=><option key={count} value={count}>{count} {count===1?"guest":"guests"}</option>)}
                      </select>
                      <p className="mt-2 text-xs text-neutral-400">
                        {unit === "perPerson" ? "Per-person pricing updates with this number."
                          : unit === "perVehicle" ? "Vehicle pricing is separate from guest count; vehicle capacity requires confirmation."
                          : unit === "perCharter" ? "Private charter capacity will be confirmed."
                          : "The provider will confirm the final price and availability."}
                      </p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-neutral-950/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>
            <button type="button" onClick={onReset} className={resetTripButtonStyle}>↻ Reset Trip</button>
          </div>
          <button type="button" onClick={onContinue} disabled={!canContinue} className={primaryButton}>Continue to Guest Details →</button>
        </div>
      </div>
    </main>
  );
}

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
          {expeditionStyle === "rideAlong"
            ? `${Number(guestCount)} passenger${Number(guestCount) === 1 ? "" : "s"} × ${summerExpeditionDays} days × $500`
            : `${summerExpeditionDays} expedition days × $${summerDailyRate.toLocaleString()}`}
        </span>

        <span>
          ${summerGuidedDaysTotal.toLocaleString()}
        </span>
      </div>

      {summerAdditionalPassengers > 0 && (
        <div className="flex justify-between gap-3">
          <span>
            {summerAdditionalPassengers} Additional Guest(s) ×
            {summerExpeditionDays} Days × $300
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
// AOE_STEP2_PHOTO_CAROUSEL_V1
// Reorder or change these filenames to customize the Step 2 photo lineup.
const expeditionCarouselPhotos = [
  "guidedday1.png",
  "c4.jpg",
  "s3.jpg",
  "C2.jpg",
  "c5.jpg",
  "c6.jpg",
  "s4.jpg"
];

const winterExpeditionCarouselPhotos = [
  "c1.jpg",
  "w1.png",
  "7day.jpg",
  "w4.png",
  "s6.jpg",
  "w6.jpg"
];

function ExpeditionPhotoCarousel({ photos = expeditionCarouselPhotos, winter = false }) {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(() => typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStart = useRef(null);
  const count = photos.length;
  const move = (direction) => setSlide(current => (current + direction + count) % count);
  useEffect(() => {
    if (!playing || hovered || focused || count < 2) return;
    const timer = window.setInterval(() => setSlide(current => (current + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [playing, hovered, focused, count, slide]);

  return (
    <div className="relative min-w-0" role="region" aria-roledescription="carousel" aria-label="Alaska expedition photos"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); } }}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-neutral-900"
        onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }}
        onTouchEnd={event => { if (touchStart.current === null) return; const distance = event.changedTouches[0].clientX - touchStart.current; touchStart.current = null; if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1); }}
        onTouchCancel={() => { touchStart.current = null; }}>
        {photos.map((photo, index) => (
          <img key={photo} src={"/images/" + encodeURIComponent(photo)}
            alt={index === 0 ? (winter ? "Winter Knik Glacier Jeep expedition" : "Guided off-road expedition through Alaska's backcountry") : "Alaska expedition gallery photo " + (index + 1)}
            loading={index === 0 ? "eager" : "lazy"} decoding="async" draggable={false}
            aria-hidden={index !== slide}
            className={"absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none " + (index === slide ? "opacity-100" : "opacity-0")} />
        ))}
        <button type="button" aria-label="Previous expedition photo" onClick={() => move(-1)} className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-2xl text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">‹</button>
        <button type="button" aria-label="Next expedition photo" onClick={() => move(1)} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-2xl text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">›</button>
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/65 px-2 py-1">
          {photos.map((photo,index) => (
            <button type="button" key={photo} aria-label={"Show expedition photo " + (index + 1)} aria-pressed={slide === index} onClick={() => setSlide(index)} className="flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <span className={"h-2 w-2 rounded-full " + (slide === index ? "bg-white" : "bg-white/45")} />
            </button>
          ))}
        </div>
        <button type="button" aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying(current => !current)} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-sm text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{playing ? "Ⅱ" : "▶"}</button>
      </div>
      <span className="sr-only" aria-live={playing && !hovered && !focused ? "off" : "polite"}>Photo {slide + 1} of {count}</span>
    </div>
  );
}

export default function PlanYourTrip() {
  const [detailExperience, setDetailExperience] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [trailLevel, setTrailLevel] = useState("");
  const [selectedPhotographyId, setSelectedPhotographyId] = useState(() => new URLSearchParams(window.location.search).get("photography") || "");
  const [dayPhotoOpen, setDayPhotoOpen] = useState(() => Boolean(new URLSearchParams(window.location.search).get("photography")));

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
  // STEP 3: Day-by-day itinerary
  // STEP 4: Guest details and checkout

  const [step, setStep] = useState(1);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [exitDestination, setExitDestination] = useState(null);
  const navigationApprovedRef = useRef(false);

// Trip configuration retained for itinerary and checkout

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

// Legacy optional-service state retained for backwards-compatible drafts
const [lodgingNights, setLodgingNights] = useState(0);
const [selectedAddOns, setSelectedAddOns] = useState([]);

// Guest information and checkout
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
        // Migrate drafts from the previous five-step flow:
        // old Step 4 (duplicate review) -> Step 3 (itinerary);
        // old Step 5 (guest details) -> Step 4 (guest details).
        if (Number.isInteger(d.step)) {
          const restoredStep = d.flowVersion === 4 ? d.step : d.step === 5 ? 4 : d.step === 4 ? 3 : d.step;
          if (restoredStep >= 1 && restoredStep <= 4) setStep(restoredStep);
        }
        if (typeof d.expeditionStyle === "string") setExpeditionStyle(d.expeditionStyle);
        if (["", "1", "2", "3"].includes(d.trailLevel)) setTrailLevel(d.trailLevel);
        if (typeof d.activityDate === "string") setActivityDate(d.activityDate);
        if (Number.isInteger(d.driverCount)) setDriverCount(Math.max(0, Math.min(1, d.driverCount)));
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
        flowVersion: 4,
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
  if (selectedPhotographyId && arrivalDate && !photographyForTrip.some(x => x.id === selectedPhotographyId)) {
    setSelectedPhotographyId("");
  }
}, [selectedPhotographyId, dayTripOnly, arrivalDate]);
const aoeDayTripSeatsValid = Number(guestCount) >= 1 && Number(guestCount) <= 12 &&
  Number(driverCount) >= 0 && Number(driverCount) <= 1 &&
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

// Multi-day summer rates only. Day-trip and winter pricing remain unchanged.
const summerDailyRate =
  expeditionStyle === "tagAlong"
    ? 350
    : expeditionStyle === "rideAlong"
      ? 500 * Number(guestCount) // $500 per guest/day when everyone rides
      : SEASONAL_RATES.summer.expeditionDay; // $1,250/day for one driver

const summerAdditionalPassengers =
  tripSeason === "summer" && expeditionStyle === "selfDrive"
    ? Math.max(0, Number(guestCount) - 1)
    : 0;

const summerPassengerTotal =
  summerAdditionalPassengers *
  300 * // $300 per additional guest/day when one AOE guest drives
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
      const drivers = Math.min(Number(driverCount), Number(guestCount), 1);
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
  const summerOffroadIncluded = !dayTripOnly && tripSeason === "summer";
  const winterOffroadIncluded = !dayTripOnly && tripSeason === "winter" && nights >= 2;
  const offroadIncluded = summerOffroadIncluded || winterOffroadIncluded;
  const optionalExcursionDays = Math.max(0, availableAdventureDays - (winterOffroadIncluded ? 1 : 0));
  // Summer day trips with priced experiences go through Stripe, just like winter.
  // A partner with no confirmed published price must first receive an inquiry.
  // Multi-day summer supports either one AOE driver or a passenger-only group.
  const needsCustomQuote = selectedPartnerExperiences.some(x => x.bookingMode === "quoteOnly") || (dayTripOnly && (hasUnpricedExperiences ||
    (!aoeDayTripSeatsValid && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier")))) ||
    (tripSeason === "summer" && !dayTripOnly && expeditionStyle === "selfDrive" && driverCount !== 1);

  const selectedPackage = availablePackages.find(
    (pkg) => pkg.slug === selectedExperience
  );

  // Day-trip checkout requires one AOE or partner activity; longer expeditions
  // can continue without additional paid partner excursions.
  const canContinue =
    step === 1
      ? datesValid && guestsValid && (driverCount >= 0 && driverCount <= Math.min(1, Number(guestCount))) && (!dayTripOnly || (Number(guestCount) - driverCount <= 11 || !selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier"))) && (tripSeason !== "summer" || dayTripOnly || summerExpeditionDays >= 1)
      : step === 2
        ? !dayTripOnly || (selectedExperiences.length === 1 && usedAdventureDays === 1 &&
            (!selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") || ["1", "2", "3"].includes(trailLevel)))
        : step === 3
          ? (!hasKnik || (
              driverCount >= 0 && driverCount <= 1 &&
              driverCount <= Number(guestCount) &&
              Number(guestCount) - driverCount <= 11
            )) &&
            (!dayTripOnly || (selectedExperiences.length === 1 && usedAdventureDays === 1))
          : false;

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
    setExpeditionStyle("selfDrive");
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
    // The itinerary is the final review. Go straight to guest details.
    setStep(4);
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

  // AOE_RESET_TRIP_BUILDER_V1
  function handleResetTrip() {
    if (!window.confirm("Reset your trip and clear all selections? This cannot be undone.")) return;
    navigationApprovedRef.current = true;
    try { window.sessionStorage.removeItem(DRAFT_KEY); } catch { /* Storage may be blocked. */ }
    window.location.replace("/plan-your-trip");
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
    const quote = experience.operator !== "AOE"
      ? partnerQuote(experience, guestCount, experienceParticipants[experience.id], dayTripOnly) : null;
    const priceInfo = getPartnerPriceInfo(experience);
    let priceLabel = "Price available on request";
    if (dayTripOnly && quote) {
      priceLabel = `$${quote.price.toLocaleString()} for your selected group · ${quote.label}`;
    } else if (priceInfo) {
      const unit = priceInfo.unitLabel ? `/${priceInfo.unitLabel}` : {perPerson:"/person",perVehicle:"/vehicle",perCharter:"/charter",perNight:"/night"}[priceInfo.unit] || "";
      priceLabel = `From $${priceInfo.customerPrice.toLocaleString("en-US")}${unit} · estimated`;
    }
    const full = !dayTripOnly && !selected && usedAdventureDays >= availableAdventureDays;
    return (
      <ExcursionListingCard
        key={experience.id}
        item={experience}
        priceLabel={priceLabel}
        selected={selected}
        disabled={full}
        onViewDetails={() => setDetailExperience(experience)}
        onSelect={() => toggleExperience(experience.id)}
        selectLabel={selected ? "✓ Selected — remove" : full ? "All adventure days scheduled" : dayTripOnly ? "Choose this tour" : quote ? "Add to my trip" : "Add — price pending"}
      />
    );
  };

  const quoteSelectedNames = selectedExperiences.map(id => {
    if (id === SUMMER_OFFROAD_DAY_ID) return SUMMER_OFFROAD_DAY.name;
    return experiences.find(ex => ex.id === id)?.name || id;
  });
  const quoteSummary = [
    `Planning step: ${step} of 4`,
    `Trip type: ${tripTypeSelected ? (dayTripOnly ? "Day Trip" : "Multi-Day Trip") : "Not chosen yet"}`,
    `Season: ${tripSeason || "Not determined yet"}`,
    `Requested dates: ${arrivalDate || "Not chosen"}${departureDate && departureDate !== arrivalDate ? ` to ${departureDate}` : ""}`,
    `Guests: ${guestCount} (${driverCount} would like to drive an AOE Jeep, ${Math.max(0, guestCount - driverCount)} riding)`,
    `Driving style: ${expeditionStyle === "tagAlong" && !dayTripOnly ? `Own vehicle / ${customerRigs} rig(s)` : dayTripOnly ? "AOE guided or partner day trip" : expeditionStyle}`,
    `Requested trail difficulty: ${dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") ? `Level ${trailLevel || "not chosen"}` : "Not applicable"}`,
    `Experiences: ${quoteSelectedNames.length ? quoteSelectedNames.join("; ") : "None selected yet"}`,
    `Photography / elopement: ${photographyAddOns.find(x => x.id === selectedPhotographyId)?.name || "Not selected"}${selectedPhotographyId ? " — $500 deposit charged at booking; remaining photography price confirmed afterward" : ""}`,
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
          attribution: readCampaign(window.location.search),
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
        <StepThreeItinerary
          arrivalDate={arrivalDate}
          departureDate={departureDate}
          guestCount={guestCount}
          driverCount={driverCount}
          tripSeason={tripSeason}
          dayTripOnly={dayTripOnly}
          expeditionStyle={expeditionStyle}
          hasKnik={hasKnik}
          selectedExperiences={selectedExperiences}
          selectedPartnerExperiences={selectedPartnerExperiences}
          experienceParticipants={experienceParticipants}
          setExperienceParticipants={setExperienceParticipants}
          selectedPhotographyId={selectedPhotographyId}
          onBack={handleBack}
          onReset={handleResetTrip}
          onContinue={handleContinue}
          canContinue={canContinue}
        />
) : step === 4 ? (
  <StepGuestReview
    arrivalDate={arrivalDate} departureDate={departureDate} guestCount={guestCount}
    tripSeason={tripSeason} expeditionStyle={expeditionStyle}
    experiencePriceItems={experiencePriceItems} totalTripEstimate={totalTripEstimate}
    estimatedDeposit={estimatedDeposit} estimatedBalance={estimatedBalance}
    lodgingCharge={lodgingCharge} selectedAirbnbNights={selectedAirbnbNights}
    jeepRentalTotal={jeepRentalTotal} billableJeepRentalDays={billableJeepRentalDays}
    guestInfo={guestInfo} setGuestInfo={setGuestInfo} winterExpeditionDays={winterExpeditionDays}
    winterBaseTotal={winterBaseTotal} aoeExtendedStayDiscount={aoeExtendedStayDiscount} transportationCharge={transportationCharge} onBack={handleBack} onReset={handleResetTrip}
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold sm:text-sm">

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

              <span className="text-neutral-400">3. Itinerary</span>
              <span className="text-neutral-400">4. Checkout</span>

            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-800">

              <div
                className="h-full rounded-full bg-orange-500 transition-all duration-300"
                style={{
                  width: `${(step / 4) * 100}%`,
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
                  Choose a trip type, your group, and your dates.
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

                <div className="mb-8">
                  <h2 className="mb-3 text-lg font-extrabold">1. Choose Your Adventure Type</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button type="button" aria-pressed={tripTypeSelected && dayTripOnly}
                      onClick={() => chooseBookingType(true)}
                      className={`rounded-2xl border p-5 text-left transition ${tripTypeSelected && dayTripOnly ? "border-orange-400 bg-orange-500/15 ring-2 ring-orange-500/30" : "border-white/20 bg-neutral-800 hover:border-orange-400"}`}>
                      <span className="block text-lg font-extrabold">Single-Day Trip</span>
                      <span className="mt-2 block text-sm text-neutral-300">{tripTypeSelected && dayTripOnly ? "✓ Selected" : "Choose single day →"}</span>
                    </button>
                    <button type="button" aria-pressed={tripTypeSelected && !dayTripOnly}
                      onClick={() => chooseBookingType(false)}
                      className={`rounded-2xl border p-5 text-left transition ${tripTypeSelected && !dayTripOnly ? "border-orange-400 bg-orange-500/15 ring-2 ring-orange-500/30" : "border-white/20 bg-neutral-800 hover:border-orange-400"}`}>
                      <span className="block text-lg font-extrabold">Multi-Day Trip</span>
                      <span className="mt-2 block text-sm text-neutral-300">{tripTypeSelected && !dayTripOnly ? "✓ Selected" : "Choose multi-day →"}</span>
                    </button>
                  </div>
                </div>
                {tripTypeSelected && (
                  <>
                    {/* Guest count is the total group size, including any driver. */}
                    <section className="mb-7">
                      <h2 className="mb-3 text-lg font-extrabold">2. How many people are coming?</h2>
                      <div className="rounded-2xl border border-white/15 bg-neutral-950/45 p-5">
                        <p className="text-sm text-neutral-300">Total guests (drivers and passengers combined)</p>
                        <div className="mt-3 flex max-w-xs items-center gap-4">
                          <button type="button" aria-label="Remove a guest"
                            onClick={() => setGuestCount(value => Math.max(1, Number(value) - 1))}
                            disabled={Number(guestCount) <= 1}
                            className="h-12 w-12 rounded-xl border border-white/20 bg-neutral-800 text-2xl font-bold hover:bg-neutral-700 disabled:opacity-40">−</button>
                          <span aria-live="polite" className="min-w-10 flex-1 text-center text-3xl font-bold">{guestCount}</span>
                          <button type="button" aria-label="Add a guest"
                            onClick={() => setGuestCount(value => Math.min(30, Number(value) + 1))}
                            disabled={Number(guestCount) >= 30}
                            className="h-12 w-12 rounded-xl border border-white/20 bg-neutral-800 text-2xl font-bold hover:bg-neutral-700 disabled:opacity-40">+</button>
                        </div>
                      </div>
                    </section>

                    <section className="mb-8">
                      <h2 className="mb-3 text-lg font-extrabold">3. Would anyone like to drive?</h2>
                      <div className="rounded-2xl border border-white/15 bg-neutral-950/45 p-5">
                        <p className="text-sm text-neutral-300">Of your {guestCount} {Number(guestCount) === 1 ? "guest" : "guests"}, would anyone like to drive an AOE Jeep?</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <button type="button" aria-pressed={Number(driverCount) === 0}
                            onClick={() => { setDriverCount(0); if (!dayTripOnly) setExpeditionStyle("rideAlong"); }}
                            className={`rounded-xl border px-4 py-4 text-left font-bold transition ${Number(driverCount) === 0 ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/20 bg-neutral-800 text-white hover:border-orange-400"}`}>
                            No, passengers only
                          </button>
                          <button type="button" aria-pressed={Number(driverCount) === 1}
                            onClick={() => { setDriverCount(1); if (!dayTripOnly) setExpeditionStyle("selfDrive"); }}
                            className={`rounded-xl border px-4 py-4 text-left font-bold transition ${Number(driverCount) === 1 ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/20 bg-neutral-800 text-white hover:border-orange-400"}`}>
                            {Number(guestCount) === 1 ? "Yes, I'll drive" : "Yes, 1 person will drive"}
                          </button>
                        </div>
                        <p aria-live="polite" className="mt-4 text-sm font-semibold text-orange-200">
                          {guestCount} {Number(guestCount) === 1 ? "guest" : "guests"} total: {Number(driverCount) === 1 ? "1 driver" : "0 drivers"} · {Number(guestCount) - Number(driverCount)} {Number(guestCount) - Number(driverCount) === 1 ? "passenger" : "passengers"}
                        </p>
                        {/* AOE_DRIVER_VEHICLE_INLINE_V1: the Jeep information lives beneath Yes, I'll drive. */}
                        {Number(driverCount) === 1 &&
                          (!dayTripOnly || selectedExperiences.includes(SUMMER_OFFROAD_DAY_ID) || selectedExperiences.includes("winter-knik-glacier")) && (
                          <div className="mt-4 rounded-xl border border-orange-400/25 bg-orange-500/5 p-4">
                            <p className="text-sm text-neutral-200">
                              Expedition vehicle: <strong className="text-white">
                                {!dayTripOnly && tripSeason === "summer" && expeditionStyle === "tagAlong"
                                  ? "Your own off-road vehicle"
                                  : "AOE Jeep Gladiator"}
                              </strong>
                            </p>
                            {(!dayTripOnly && expeditionStyle !== "tagAlong") && (
                              <p className="mt-1 text-xs text-neutral-300">
                                Drive our expedition-equipped Jeep Gladiator while following your guide.
                              </p>
                            )}
                            {!dayTripOnly && tripSeason === "summer" && (
                              <div className="mt-3 border-t border-white/10 pt-3">
                                <button type="button"
                                  className="text-left text-xs font-semibold text-orange-200 underline-offset-2 hover:underline"
                                  onClick={() => {
                                    setExpeditionStyle(current => current === "tagAlong" ? "selfDrive" : "tagAlong");
                                    setDriverCount(1);
                                  }}>
                                  {expeditionStyle === "tagAlong"
                                    ? "Switch back to an AOE Jeep Gladiator"
                                    : "Bringing your own off-road rig? View tag-along option"}
                                </button>
                                {expeditionStyle === "tagAlong" && (
                                  <p className="mt-2 text-xs leading-5 text-neutral-300">
                                    Guided tag-along is $350 per rig per expedition day. Passengers in your rig are included; lodging and airport transportation are not included.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        {dayTripOnly && selectedExperiences.some(id => id === SUMMER_OFFROAD_DAY_ID || id === "winter-knik-glacier") && Number(guestCount) - Number(driverCount) > 11 && (
                          <p role="alert" className="mt-2 text-sm text-red-300">Our Jeeps have up to 11 passenger seats. Please reduce your group size.</p>
                        )}
                      </div>
                    </section>
                    <h2 className="mb-3 text-lg font-extrabold">{dayTripOnly ? "4. Select Your Day-Trip Date" : "4. Select Your Travel Dates"}</h2>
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
{/* The duplicate vehicle section was removed; selection is made above. */}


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
                  {offroadIncluded ? "Step 2 — Customize Your Expedition" : "Step 2 — Build Your Alaska Adventure"}
                </div>

                <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">
                 {offroadIncluded ? "Your Off-Road Adventure Starts Here" : dayTripOnly ? "Build Your Day Trip" : "Build Your Expedition"}
                </h1>

                <p className="mx-auto mt-4 max-w-3xl text-lg text-neutral-300">
                  {dayTripOnly
                    ? "Choose one Jeep adventure or a local Alaska excursion."
                    : summerOffroadIncluded
                      ? "Every summer expedition is built around guided off-road trails, backcountry camping and exploring Alaska."
                      : winterOffroadIncluded
                        ? "Every winter expedition includes a guided off-road adventure to Knik Glacier and exploring Alaska’s winter landscapes."
                        : "Choose how you would like to spend your adventure days."}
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

              {offroadIncluded && (
                <section className="mb-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5" aria-label="Included expedition">
                  <h2 className="text-xl font-extrabold text-emerald-200">{winterOffroadIncluded ? "✓ Your Knik Glacier Expedition Is Included" : "✓ Your Off-Road Expedition Is Included"}</h2>
                  <div className="mt-4 grid items-center gap-5 md:grid-cols-2">
                    <ExpeditionPhotoCarousel key={tripSeason} photos={winterOffroadIncluded ? winterExpeditionCarouselPhotos : expeditionCarouselPhotos} winter={winterOffroadIncluded} />
                    <div>
                      <p className="text-sm leading-relaxed text-neutral-200">{winterOffroadIncluded ? "Explore Alaska beyond the pavement. Your winter expedition includes a guided Jeep adventure toward Knik Glacier, snow-covered trails and frozen landscapes, with routes and glacier access dependent on conditions." : "Explore Alaska beyond the pavement. We plan guided trails, remote destinations and backcountry camping, with lodging along the way as needed."}</p>
                      <div className="mt-4 grid gap-x-3 gap-y-2 text-sm text-neutral-200 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                        {winterOffroadIncluded ? (<>
                          <span>✓ Guided Knik Glacier expedition</span>
                          <span>✓ Expedition Jeep — drive or ride</span>
                          <span>✓ Airbnb lodging</span>
                          <span>✓ Transportation included</span>
                          <span>✓ Hot lunch and warm drinks at Knik</span>
                          <span>✓ Personalized itinerary</span>
                        </>) : (<>
                          <span>✓ Guided off-road trails</span>
                          <span>✓ Backcountry camping</span>
                          <span>✓ Remote Alaska exploration</span>
                          <span>✓ Personalized itinerary</span>
                        </>)}
                      </div>
                    </div>
                  </div>
                </section>
              )}
              {/* AVAILABLE ADVENTURE DAYS: separates primary expedition from add-ons */}
<div className="rounded-2xl border border-white/10 bg-neutral-900 p-5">

  <div className="flex flex-wrap items-center justify-between gap-3">

    <div>
      <h3 className="text-lg font-bold">
        {summerOffroadIncluded ? "Add some excursions along the way." : "Add some excursions along the way."}
      </h3>

      <p className="mt-1 text-sm text-neutral-400">
                    {dayTripOnly
          ? "One adventure may be selected for this date."
          : tripSeason === "winter" && nights > 0
            ? "Add local excursions to your winter itinerary if you wish. No add-ons are required. One adventure day is reserved for Knik Glacier."
            : summerOffroadIncluded
              ? "Add local excursions to your off-road itinerary if you wish. No add-ons are required."
              : "Use these days for guided Jeep wheeling or optional Alaska excursions."}
      </p>
    </div>

    <div className="text-right">
      <div className="text-2xl font-extrabold text-orange-400">
        {winterOffroadIncluded ? partnerExperienceCount : usedAdventureDays} / {winterOffroadIncluded ? optionalExcursionDays : availableAdventureDays}
      </div>

      <div className="text-xs text-neutral-400">
        {offroadIncluded ? "Excursion days selected" : "Adventure days scheduled"}
      </div>
    </div>

  </div>

  {!dayTripOnly && usedAdventureDays >= availableAdventureDays && availableAdventureDays > 0 && (
    <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
      {winterOffroadIncluded && optionalExcursionDays === 0 ? "Your available adventure day is reserved for Knik Glacier. Extend your trip to add optional excursions." : offroadIncluded ? "All optional excursion slots are filled. Remove an excursion or extend your trip to add another. Your off-road expedition is still included." : "All available adventure days are scheduled. Remove an optional excursion or extend your trip to add another."}
    </p>
  )}

</div>


              {/* Single-day bookings still need to choose their actual tour and trail level.
                  Multi-day trip inclusions are shown in Step 3's itinerary instead. */}
              {dayTripOnly && (
                <section className="mb-8 rounded-3xl border border-white/15 bg-neutral-900/40 p-4 sm:p-6" aria-label="Choose your single-day adventure">
                  <h2 className="mb-3 text-xl font-extrabold text-white sm:text-2xl">Choose your single-day adventure</h2>
                  <p className="mb-5 text-sm text-neutral-300">Choose guided Jeep wheeling or a local Alaska excursion.</p>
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
                        <img src="/images/excursions/winterknik.jpg" alt="Winter Knik Glacier in an AOE Jeep" className="aspect-video w-full bg-black object-contain sm:w-48" loading="lazy" />
                        <span className="flex flex-1 flex-col justify-center p-5">
                          <strong className="text-xl text-white">Knik Glacier 4x4 Day Trip</strong>
                          <span className="mt-2 text-sm text-neutral-300">Join us for a 6–8-hour guided 4x4 adventure to Knik Glacier. Drive one of our expedition-ready Jeeps or ride as a passenger. From Anchorage, allow approximately 45 minutes of travel each way to and from the trailhead. From the trailhead, expect about one hour of off-road driving each way to the glacier lake, plus approximately an hour and a half exploring the frozen lake and walking among the icebergs, as conditions allow. We can stop along the way to pick up food and drinks if needed. Food and drinks are not included in this day trip.</span>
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
                </section>
              )}
              {dayTripOnly ? (
              <><div className="mb-5">
                <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Or choose another Alaska excursion</h2>
                <p className="mt-1 text-sm text-neutral-400">Select a category below to explore available local tours.</p>
              </div>
              {/* Both seasons reveal activity, tour type, then matching excursions. */}
              {tripSeason === "summer" ? (
                <SimpleCategoryExplorer season="summer" items={partnerAddOns} renderCard={renderAddOnCard} />
              ) : (
                <SimpleCategoryExplorer season="winter" items={partnerAddOns} renderCard={renderAddOnCard} />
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
              ) : (
                <GuidedAddOnFlow
                  season={tripSeason}
                  items={partnerAddOns}
                  selectedIds={selectedPartnerExperiences.map(item => item.id)}
                  maxAddOns={Math.max(0, availableAdventureDays - (tripSeason === "winter" && hasKnik ? 1 : 0))}
                  onToggle={toggleExperience}
                  onViewDetails={setDetailExperience}
                  getPriceLabel={(experience) => {
                    const quote = partnerQuote(experience, guestCount, experienceParticipants[experience.id], false);
                    if (quote) return `Estimated $${quote.price.toLocaleString()} for your group`;
                    const info = getPartnerPriceInfo(experience);
                    if (info) return `From $${info.customerPrice.toLocaleString()} · estimated`;
                    return "Custom quote — price confirmed by your guide";
                  }}
                  photographyItems={photographyForTrip}
                  selectedPhotographyId={selectedPhotographyId}
                  onPhotographyToggle={(id) => setSelectedPhotographyId(current => current === id ? "" : id)}
                  onSkip={() => {
                    setSelectedExperiences(current => current.filter(id => !experiences.some(ex => ex.id === id && ex.operator !== "AOE")));
                    setSelectedPhotographyId("");
                    handleContinue();
                  }}
                  onFinish={handleContinue}
                />
              )}
              {dayTripOnly && selectedExperiences.length === 1 && photographyForTrip.length > 0 && (
                <section className="mt-6 rounded-2xl border border-orange-400/25 bg-neutral-900/65 p-5">
                  <h3 className="text-lg font-extrabold text-white">Would you like professional photography on your day trip?</h3>
                  <p className="mt-2 text-sm text-neutral-300">Optional — no additional adventure day. A $500 photography deposit is collected at checkout and credited toward your final photography cost.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" onClick={() => setDayPhotoOpen(true)} aria-pressed={dayPhotoOpen} className={`rounded-xl border px-4 py-3 text-sm font-bold ${dayPhotoOpen ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/30 text-white"}`}>Yes, add photography</button>
                    <button type="button" onClick={() => {setDayPhotoOpen(false);setSelectedPhotographyId("");}} aria-pressed={!dayPhotoOpen} className={`rounded-xl border px-4 py-3 text-sm font-bold ${!dayPhotoOpen ? "border-orange-400 bg-orange-500/15 text-orange-200" : "border-white/30 text-white"}`}>No thanks</button>
                  </div>
                  {dayPhotoOpen && <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {photographyForTrip.map(item => <button type="button" key={item.id} onClick={() => setSelectedPhotographyId(item.id)} aria-pressed={selectedPhotographyId === item.id} className={`rounded-xl border p-4 text-left ${selectedPhotographyId === item.id ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-950 hover:border-orange-400"}`}>
                      <strong className="block text-sm text-white">{item.name}</strong>
                      <span className="mt-2 block text-sm font-bold text-orange-200">{selectedPhotographyId === item.id ? "✓ Selected" : "$500 deposit at checkout"}</span>
                    </button>)}
                  </div>}
                </section>
              )}
              {/* NO EXPERIENCES AVAILABLE */}

{visibleExperiences.length === 0 && !offroadIncluded && (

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

          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">

            <div className="flex flex-wrap items-center gap-2">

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
                <button type="button" disabled className={`${secondaryButton} disabled:cursor-not-allowed disabled:opacity-40`}>← Back</button>
              )}

              <button type="button" onClick={handleResetTrip} className={resetTripButtonStyle}>↻ Reset Trip</button>

              {step === 2 && (
                <div className="mt-2 text-sm text-orange-300">
                      {offroadIncluded ? `${winterOffroadIncluded ? "Knik Glacier expedition" : "Off-road expedition"} included · ${selectedPartnerExperiences.length} excursion${selectedPartnerExperiences.length !== 1 ? "s" : ""} selected` : `${selectedExperiences.length} adventure${selectedExperiences.length !== 1 ? "s" : ""} selected`}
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
                ? offroadIncluded ? "Customize Your Expedition →" : "See Available Adventures →"
                : "Continue to Build Itinerary →"}
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

/* =====================================================
   STEP 4 — GUEST DETAILS AND SECURE RESERVATION
   (the day-by-day itinerary in Step 3 replaces the review screen)
===================================================== */
function StepGuestReview({arrivalDate, departureDate, guestCount, tripSeason,
  expeditionStyle, experiencePriceItems, totalTripEstimate, estimatedDeposit,
  estimatedBalance, lodgingCharge, selectedAirbnbNights,
  jeepRentalTotal, billableJeepRentalDays, winterExpeditionDays, winterBaseTotal,
  aoeExtendedStayDiscount, transportationCharge, guestInfo, setGuestInfo, onBack,
  selectedExperiences, experienceParticipants, driverCount, customerRigs, trailLevel,
  hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly, selectedPhotographyId, onReset}) {
  const [checkoutLoading,setCheckoutLoading] = useState(false);
  const [checkoutError,setCheckoutError] = useState("");
  const [inquirySent,setInquirySent] = useState(false);
  const photographyDeposit = selectedPhotographyId ? Number(photographyAddOns.find(p => p.id === selectedPhotographyId)?.photographyDepositDollars || 0) : 0;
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
            source:"Trip Builder — custom quote request", attribution: readCampaign(window.location.search)}})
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
          selectedExperiences,experienceParticipants,guestInfo,photographyId:selectedPhotographyId}})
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
        <div className="text-sm font-bold uppercase tracking-widest text-orange-400">Step 4 — Guest Details & Reservation</div>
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
          <div className="mt-4 space-y-2">{experiencePriceItems.map(item=><div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.name}</span><span>{item.price > 0 ? `$${item.price.toLocaleString()}` : item.label.startsWith("Included") ? "Included" : "TBD"}</span></div>)}
            {selectedPhotographyId && <div className="flex justify-between gap-3 text-sm"><span>{photographyAddOns.find(p => p.id === selectedPhotographyId)?.name || "Professional photography"} — deposit</span><span>${photographyDeposit.toLocaleString()}</span></div>}
          </div>
          {tripSeason === "winter" && !dayTripOnly && (
            <div className="mt-4 space-y-2 text-sm text-neutral-300">
              {winterBaseTotal > 0 && <p>AOE winter: {winterExpeditionDays} day(s) × ($600 first guest + $300 per additional guest) = ${winterBaseTotal.toLocaleString()}</p>}
              <p>AOE Jeep + Airbnb lodging: included with multi-day winter expedition</p>
            </div>
          )}
          {needsCustomQuote ? <p className="mt-4 border-t border-white/10 pt-4 text-lg font-bold text-orange-300">Pricing to be confirmed by your guide — no payment due with this inquiry.</p> : <>
            <div className="mt-4 border-t border-white/10 pt-4 text-2xl font-bold text-orange-300">Estimated total{hasUnpricedExperiences ? " (excluding TBD excursions)" : ""}: ${(totalTripEstimate + photographyDeposit).toLocaleString()}</div>
            <p className="mt-2 text-sm text-neutral-300">Estimated payment due now: ${(estimatedDeposit + photographyDeposit).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</p>
            <p className="mt-1 text-sm text-neutral-400">Remaining expedition balance: ${estimatedBalance.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</p>
            {selectedPhotographyId && <p className="mt-2 text-sm text-orange-200">$500 photography deposit included in payment due now; credited to final photography cost. Any additional photography balance is confirmed with you after booking. Photographer availability and coverage are subject to confirmation.</p>}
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>
            <button type="button" onClick={onReset} className={resetTripButtonStyle}>↻ Reset Trip</button>
          </div>
          <span className="text-sm font-semibold text-orange-300">Step 4 of 4</span>
        </div>
      </div>
    </main>
  );
}
