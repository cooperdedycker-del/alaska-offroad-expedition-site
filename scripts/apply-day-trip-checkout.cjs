/* Safe, idempotent server checkout patch for day trips. Does not deploy. */
const fs = require('node:fs');
const path = require('node:path');
const target = path.resolve(process.cwd(), 'api/create-checkout-session.js');
if (!fs.existsSync(target)) {
  console.error('Missing api/create-checkout-session.js — run this in the project root.');
  process.exit(1);
}
let source = fs.readFileSync(target, 'utf8');
if (source.includes('AOE_SUMMER_DAY_TRIP_SERVER_V3')) {
  console.log('Day-trip checkout patch already installed. No change.');
  process.exit(0);
}
const original = source;
const patches = [
  {
    "label": "enable same-day summer and winter trips",
    "old": "const dayTrip = season === \"winter\" && nights === 0;",
    "new": "const dayTrip = nights === 0; // Day trip in either season"
  },
  {
    "label": "summer day trips allowed",
    "old": "  if (season === \"summer\" && nights < 1) return res.status(400).json({error:\"Summer expeditions require arrival and departure travel days.\"});\n",
    "new": ""
  },
  {
    "label": "single day-trip experience",
    "old": "if (dayTrip && selectedExperiences.length !== 1) return res.status(400).json({error:\"Choose exactly one winter day-trip experience.\"});",
    "new": "if (dayTrip && selectedExperiences.length !== 1) return res.status(400).json({error:\"Choose exactly one day-trip experience.\"});"
  },
  {
    "label": "no multi-day rate applied to day-trip",
    "old": "if (season === \"summer\") {\n    const arrivalDeparture = 0;",
    "new": "if (season === \"summer\" && !dayTrip) {\n    const arrivalDeparture = 0;"
  },
  {
    "label": "server-owned summer Jeep day-trip pricing",
    "old": "  for (const id of selectedExperiences) {\n    if (id === \"custom-offroad-expedition\") continue;\n    const ex = experiences.find",
    "new": "  // AOE_SUMMER_DAY_TRIP_SERVER_V3 — unified same-day pricing and quote fallback.\n  for (const id of selectedExperiences) {\n    if (id === \"custom-offroad-expedition\") {\n      if (dayTrip) return res.status(400).json({error:\"Select a specific day-trip activity.\"});\n      continue;\n    }\n    if (id === \"aoe-summer-guided-day-trip\") {\n      if (!dayTrip || season !== \"summer\") return res.status(400).json({error:\"Summer guided wheeling is only offered as a summer day trip.\"});\n      const drivers = Number(driverCount);\n      if (!Number.isInteger(drivers) || drivers < 0 || drivers > 2 || drivers > guests || guests - drivers > 11)\n        return res.status(400).json({error:\"Invalid AOE driver/passenger selection.\"});\n      let price;\n      let description;\n      if (expeditionStyle === \"tagAlong\") {\n        const rigs = Number(customerRigs);\n        if (!Number.isInteger(rigs) || rigs < 1 || rigs > 6 || rigs > guests)\n          return res.status(400).json({error:\"Invalid number of customer-owned rigs.\"});\n        price = rigs * rates.tagAlongRigDay;\n        description = \"Guided summer day trip — \" + rigs + \" customer-owned rig(s)\";\n      } else if (expeditionStyle === \"selfDrive\" || expeditionStyle === \"rideAlong\") {\n        price = drivers > 0\n          ? drivers * rates.expeditionDay + (guests - drivers) * rates.additionalGuestDay\n          : guests * 350;\n        description = \"Guided summer day trip — \" + drivers + \" driver(s), \" + (guests - drivers) + \" passenger(s)\";\n      } else return res.status(400).json({error:\"Invalid day-trip driving style.\"});\n      excursionTotal += price;\n      details.push({id, name:description, price, participants:guests, transfer:0, pricingTBD:false});\n      lineItems.push({name:description, amount:price});\n      continue;\n    }\n    const ex = experiences.find"
  },
  {
    "label": "Knik day-trip strict season",
    "old": "    if (id === \"winter-knik-glacier\") {\n      if (season !== \"winter\") return res.status(400).json({error:\"Knik winter tours require winter dates.\"});",
    "new": "    if (id === \"winter-knik-glacier\") {\n      if (season !== \"winter\" || (dayTrip && ![11,12,1,2].includes(Number(arrivalDate.slice(5,7))))) return res.status(400).json({error:\"Knik winter day trips are offered November through February.\"});"
  },
  {
    "label": "seasonal partner daytrip transfer",
    "old": "    const transfer =\n      dayTrip && ex.operator !== \"AOE\"\n        ? rates.partnerTransferPerExcursion\n        : 0;",
    "new": "    const transfer =\n      dayTrip && ex.operator !== \"AOE\"\n        ? (season === \"summer\" ? BOOKING_RATES.partnerTransportRoundTrip : rates.partnerTransferPerExcursion)\n        : 0;"
  },
  {
    "label": "unpriced daytrip must use optional quote",
    "old": "    const pricingTBD = ex.operator !== \"AOE\" && !(Number(ex.publishedBasePrice) > 0 && [\"perPerson\", \"perVehicle\", \"perCharter\", \"perNight\"].includes(ex.publishedPriceUnit));\n    details.push",
    "new": "    const pricingTBD = ex.operator !== \"AOE\" && !(Number(ex.publishedBasePrice) > 0 && [\"perPerson\", \"perVehicle\", \"perCharter\", \"perNight\"].includes(ex.publishedPriceUnit));\n    if (dayTrip && pricingTBD) return res.status(400).json({error:`${ex.name} needs a confirmed price. Please request a quote instead.`});\n    details.push"
  },
  {
    "label": "universal day-trip label",
    "old": "packageName:dayTrip ? (details[0]?.name || \"Winter day trip\")",
    "new": "packageName:dayTrip ? (details[0]?.name || \"Day trip\")"
  },
  {
    "label": "accurate daytrip seat metadata",
    "old": "    drivers:String(selectedExperiences.includes(\"winter-knik-glacier\") ? Number(driverCount) : (season === \"summer\" && expeditionStyle === \"selfDrive\" ? 1 : 0)),\n    passengers:String(selectedExperiences.includes(\"winter-knik-glacier\") ? guests - Number(driverCount) : Math.max(0,guests - 1)),",
    "new": "    drivers:String(dayTrip ? Number(driverCount) : (selectedExperiences.includes(\"winter-knik-glacier\") ? Number(driverCount) : (season === \"summer\" && expeditionStyle === \"selfDrive\" ? 1 : 0))),\n    passengers:String(dayTrip ? guests - Number(driverCount) : (selectedExperiences.includes(\"winter-knik-glacier\") ? guests - Number(driverCount) : Math.max(0,guests - 1))),"
  }
];
try {
  for (const patch of patches) {
    const index = source.indexOf(patch.old);
    if (index === -1 || source.indexOf(patch.old, index + patch.old.length) !== -1) {
      throw new Error('Cannot safely locate exact checkout section: ' + patch.label + '. The file may have been edited. Nothing was written.');
    }
    source = source.slice(0, index) + patch.new + source.slice(index + patch.old.length);
    console.log('Ready: ' + patch.label);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const backup = target + '.before-unified-daytrips.bak';
if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, 'utf8');
fs.writeFileSync(target, source, 'utf8');
console.log('Updated Stripe server checkout and saved the original as ' + path.basename(backup));
