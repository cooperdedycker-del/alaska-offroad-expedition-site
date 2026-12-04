/* AOE day-trip pricing patch. Existing multi-day formulas remain untouched. */
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = process.cwd();
const paths = {
  checkout: path.join(root, 'api/create-checkout-session.js'),
  experiences: path.join(root, 'src/data/experiences.js'),
  packages: path.join(root, 'src/data/packages.js'),
};
const marker = 'AOE_STANDALONE_DAY_TRIP_RATES_V6';
function fail(message) { console.error('ABORTED — ' + message); process.exit(1); }
for (const filename of [...Object.values(paths), path.join(root, 'src/data/dayTripPricing.mjs')]) if (!fs.existsSync(filename)) fail('Missing ' + filename);
let input = Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,fs.readFileSync(v,'utf8')]));
if (input.checkout.includes(marker)) { console.log('Rate patch already applied. No changes.'); process.exit(0); }
if (!input.checkout.includes('AOE_SUMMER_DAY_TRIP_SERVER_V3')) {
  const installer = path.join(root,'scripts/apply-day-trip-checkout.cjs');
  if (!fs.existsSync(installer)) fail('Missing previous day-trip installer');
  try { execFileSync(process.execPath,[installer],{cwd:root,stdio:'inherit'}); }
  catch { fail('Previous day-trip installer failed; nothing new written by this script.'); }
  input.checkout = fs.readFileSync(paths.checkout,'utf8');
}
function one(source,before,after,label) {
  const occur=source.split(before).length-1;
  if(occur!==1) throw Error(`${label}: expected one match, found ${occur}. No new changes written.`);
  return source.replace(before,after);
}
function between(source,from,to,replacement,label) {
  const start=source.indexOf(from);
  const end=start>=0?source.indexOf(to,start+from.length):-1;
  if(start<0 || end<0 || source.indexOf(from,start+1)>=0)throw Error(`${label}: cannot locate unique section`);
  return source.slice(0,start)+replacement+source.slice(end);
}
let out={...input};
try {
  out.checkout=one(out.checkout,'import { partnerExperienceTotalCents, quotedBookingAmounts } from "../src/data/bookingPricing.mjs";',
    'import { partnerExperienceTotalCents, quotedBookingAmounts } from "../src/data/bookingPricing.mjs";\nimport {dayTripSeatTotal,partnerDayTripPrice,partnerDayTripTransport} from "../src/data/dayTripPricing.mjs";', 'shared day-trip pricing import');
  out.checkout=one(out.checkout,'    passengerPrice: 395,\n    maxDrivers: 2,','    passengerPrice: 350,\n    maxDrivers: 2,','Knik package rate');
  out.checkout=between(out.checkout,'      let price;\n      let description;', '      excursionTotal += price;',
    `      // ${marker}: Day-trip-only price; multi-day stays unchanged.\n      if (!["1","2","3"].includes(String(booking.trailLevel || ""))) return res.status(400).json({error:"Choose a Level 1, 2, or 3 day-trip trail."});\n      const price = dayTripSeatTotal({season:"summer",guests,drivers});\n      const description = "Summer guided wheeling — " + drivers + " driver(s), " + (guests-drivers) + " passenger(s), Level " + booking.trailLevel;\n`, 'summer wheeling daytrip branch');
  out.checkout=one(out.checkout,
    '      price = dayTrip ? drivers * rates.knikDriver + (guests - drivers) * rates.knikPassenger : 0; // Multi-day winter Knik is included.',
    '      if (dayTrip && !["1","2","3"].includes(String(booking.trailLevel || ""))) return res.status(400).json({error:"Choose a Level 1, 2, or 3 day-trip trail."});\n      price = dayTrip ? dayTripSeatTotal({season:"winter",guests,drivers}) : 0; // Multi-day Knik remains included.',
    'winter daytrip Knik price');
  const partnerStart='       participants = unit === "perPerson" ? Number(experienceParticipants[id] ?? guests) : 1;';
  const partnerEnd='     } else {\n       return res.status(400).json({error:`Experience cannot be priced: ${ex.name}.`});';
  out.checkout=between(out.checkout,partnerStart,partnerEnd,
    `       // For day trips the entire group drives partner vehicle quantities,\n       // while the multi-day per-person / per-vehicle calculation is unchanged.\n       const dayTripQuote = dayTrip ? partnerDayTripPrice({\n         experience:ex, guestCount:guests, participants:Number(experienceParticipants[id] ?? guests),\n       }) : null;\n       if (dayTrip && !dayTripQuote) return res.status(400).json({error:\`\${ex.name} needs a confirmed price or verified vehicle capacity. Please request a quote.\`});\n       participants = dayTrip ? dayTripQuote.participants : unit === "perPerson" ? Number(experienceParticipants[id] ?? guests) : 1;\n       if (!Number.isInteger(participants) || participants < 1 || (unit === "perPerson" && participants > guests)) return res.status(400).json({error:\`Invalid quantity for \${ex.name}.\`});\n       price = dayTrip ? dayTripQuote.price : isConfirmedPrice\n         ? partnerExperienceTotalCents({providerUnitPriceDollars:Number(ex.publishedBasePrice),quantity:participants}) / 100\n         : 0;\n`,
    'partner daytrip group price');
  out.checkout=one(out.checkout,
    '    if (!ex) return res.status(400).json({error:`Unknown experience: ${id}`});',
    '    if (!ex) return res.status(400).json({error:`Unknown experience: ${id}`});\n    if (dayTrip && (ex.active === false || ex.tripBuilder === false)) return res.status(400).json({error:"This partner excursion is not currently available for online booking. Please request a quote."});',
    'exclude disabled partner tours from day-trip checkout');
  out.checkout=one(out.checkout,
    '    const transfer =\n      dayTrip && ex.operator !== "AOE"\n        ? (season === "summer" ? BOOKING_RATES.partnerTransportRoundTrip : rates.partnerTransferPerExcursion)\n        : 0;',
    '    const transfer = dayTrip && ex.operator !== "AOE" ? partnerDayTripTransport(guests) : 0;',
    'round-trip partner transportation');
  out.checkout=one(out.checkout,
    '    totalGuests:String(guests), lodgingPreference:dayTrip ? "Not included for standalone day trip" : "AOE lodging included",',
    '    totalGuests:String(guests), trailLevel:dayTrip && (selectedExperiences.includes("aoe-summer-guided-day-trip") || selectedExperiences.includes("winter-knik-glacier")) ? String(booking.trailLevel || "") : "", lodgingPreference:dayTrip ? "Not included for standalone day trip" : "AOE lodging included",',
    'checkout metadata trail level');
  out.experiences=one(out.experiences,'  winterKnikPassenger: 395,','  winterKnikPassenger: 350,','BOOKING_RATES winter day passenger');
  out.experiences=one(out.experiences,'    knikPassenger: 395,','    knikPassenger: 350,','SEASONAL_RATES day passenger');
  let a=out.experiences.indexOf('"id": "winter-knik-glacier"');let b=out.experiences.indexOf('"id": "custom-offroad-expedition"');
  if (a<0 || b<=a)throw Error('Cannot find winter Knik in master catalog');
  out.experiences=out.experiences.slice(0,a)+one(out.experiences.slice(a,b),'"passengerPrice": 395,','"passengerPrice": 350,','master catalog winter seat')+out.experiences.slice(b);
  out.packages=one(out.packages,'    passengerPrice: 395,','    passengerPrice: 350,','Knik package seat');
  out.packages=one(out.packages,'    priceLabel: "Drivers $695 • Passengers $395",','    priceLabel: "Drivers $695 • Passengers $350",','Knik package card');
} catch(error) { fail(error.message); }
for(const [key,target] of Object.entries(paths)) {
  const backup=target+'.before-standalone-v6.bak';
  if(!fs.existsSync(backup))fs.writeFileSync(backup,fs.readFileSync(target,'utf8'));
  fs.writeFileSync(target,out[key]);
  console.log('Updated '+path.relative(root,target));
}
console.log('Day-trip rates and transportation applied; multi-day formulas untouched.');
