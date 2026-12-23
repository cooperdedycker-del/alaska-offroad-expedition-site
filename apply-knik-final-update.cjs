// Run in the website root: node .\apply-knik-final-update.cjs
// Combines the rate, photo and description updates; works after earlier patches too.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const files = {
  rates: 'src/data/dayTripPricing.mjs',
  experiences: 'src/data/experiences.js',
  packages: 'src/data/packages.js',
  checkout: 'api/create-checkout-session.js',
  planner: 'src/pages/PlanYourTrip.jsx',
  tests: 'scripts/test-day-trip-rates.mjs'
};
const originals = Object.fromEntries(Object.entries(files).map(([k,p])=>[k,fs.readFileSync(p,'utf8')]));
const next = Object.fromEntries(Object.entries(originals).map(([key,s])=>[key,s.replace(/\r\n/g,"\n")]));
const marker = '// AOE_KNIK_SEATS_995_495_V2';
function one(key, pattern, replacement) {
  const re = new RegExp(pattern.source, 'g');
  const hits = [...next[key].matchAll(re)];
  if(hits.length!==1) throw new Error('Expected exactly one match in '+files[key]+': '+pattern+'; found '+hits.length+'. No files written.');
  next[key]=next[key].replace(re,typeof replacement==='function'?replacement:()=>replacement);
}
const oldPhoto = '/images/knik-winter-package.png';
const newPhoto = '/images/excursions/winterknik.jpg';

one('rates', /DAY_TRIP_DRIVER_RATES = Object\.freeze\(\{ summer: 1000, winter: (695|995) \}\)/,
    'DAY_TRIP_DRIVER_RATES = Object.freeze({ summer: 1000, winter: 995 })');
one('rates', /DAY_TRIP_PASSENGER_RATES = Object\.freeze\(\{ summer: 600, winter: (350|395|495) \}\)/,
    'DAY_TRIP_PASSENGER_RATES = Object.freeze({ summer: 600, winter: 495 })');
if(!next.rates.includes(marker)) next.rates = marker+'\n'+next.rates;
const driver = 'DAY_TRIP_DRIVER_RATES.winter';
const passenger = 'DAY_TRIP_PASSENGER_RATES.winter';
for(const key of ['experiences','packages']) {
  if(!next[key].includes('DAY_TRIP_DRIVER_RATES')) {
    if(next[key].includes('DAY_TRIP_PASSENGER_RATES')) {
      one(key, /import \{ DAY_TRIP_PASSENGER_RATES \} from "\.\/dayTripPricing\.mjs";/, 'import { DAY_TRIP_DRIVER_RATES, DAY_TRIP_PASSENGER_RATES } from "./dayTripPricing.mjs";');
    } else next[key]='import { DAY_TRIP_DRIVER_RATES, DAY_TRIP_PASSENGER_RATES } from "./dayTripPricing.mjs";\n'+next[key];
  }
}
one('experiences', /winterKnikDriver: (?:695|995|DAY_TRIP_DRIVER_RATES\.winter),/, 'winterKnikDriver: '+driver+',');
one('experiences', /knikDriver: (?:695|995|DAY_TRIP_DRIVER_RATES\.winter),/, 'knikDriver: '+driver+',');
one('experiences', /"driverPrice": (?:695|995|DAY_TRIP_DRIVER_RATES\.winter),/, '"driverPrice": '+driver+',');
one('experiences', /winterKnikPassenger: (?:350|395|495|DAY_TRIP_PASSENGER_RATES\.winter),/, 'winterKnikPassenger: '+passenger+',');
one('experiences', /knikPassenger: (?:350|395|495|DAY_TRIP_PASSENGER_RATES\.winter),/, 'knikPassenger: '+passenger+',');
one('experiences', /"passengerPrice": (?:350|395|495|DAY_TRIP_PASSENGER_RATES\.winter),/, '"passengerPrice": '+passenger+',');
one('packages', /driverPrice: (?:695|995|DAY_TRIP_DRIVER_RATES\.winter),/, 'driverPrice: '+driver+',');
one('packages', /passengerPrice: (?:350|395|495|DAY_TRIP_PASSENGER_RATES\.winter),/, 'passengerPrice: '+passenger+',');
one('packages', /priceLabel: (?:"Drivers \$(?:695|995) • Passengers \$(?:350|395|495)"|"Drivers \$(?:695|995) • Passengers \$" \+ DAY_TRIP_PASSENGER_RATES\.winter|"Drivers \$" \+ DAY_TRIP_DRIVER_RATES\.winter \+ " • Passengers \$" \+ DAY_TRIP_PASSENGER_RATES\.winter),/,
  'priceLabel: "Drivers $" + '+driver+' + " • Passengers $" + '+passenger+',');
if(!next.checkout.includes('DAY_TRIP_DRIVER_RATES')) {
  one('checkout', /import \{dayTripSeatTotal,partnerDayTripPrice,partnerDayTripTransport(?:,DAY_TRIP_PASSENGER_RATES)?\} from "\.\.\/src\/data\/dayTripPricing\.mjs";/,
    'import {dayTripSeatTotal,partnerDayTripPrice,partnerDayTripTransport,DAY_TRIP_DRIVER_RATES,DAY_TRIP_PASSENGER_RATES} from "../src/data/dayTripPricing.mjs";');
}
one('checkout', /driverPrice: (?:695|995|DAY_TRIP_DRIVER_RATES\.winter),/, 'driverPrice: '+driver+',');
one('checkout', /passengerPrice: (?:350|395|495|DAY_TRIP_PASSENGER_RATES\.winter),/, 'passengerPrice: '+passenger+',');
for(const key of ['experiences','packages','planner']) {
  if(next[key].includes(oldPhoto)) {
    if(!fs.existsSync('public'+newPhoto)) throw new Error('Required existing image missing: public'+newPhoto);
    next[key]=next[key].split(oldPhoto).join(newPhoto);
  }
}
next.experiences=next.experiences.replace(/"\/images\/excursions\/winterknik\.jpg",\s*"\/images\/excursions\/winterknik\.jpg"/g, '"'+newPhoto+'"');
next.planner=next.planner.replace(/"knik-winter-package\.png"/g,'"excursions/winterknik.jpg"');
if(next.planner.includes('"excursions/winterknik.jpg"')) next.planner=next.planner.replace('encodeURIComponent(photo)', 'photo.split("/").map(encodeURIComponent).join("/")');
one('tests', /seat\('winter',2,0\),(700|790|990),/, "seat('winter',2,0),990,");
one('tests', /seat\('winter',2,1\),(1045|1090|1190|1490),/, "seat('winter',2,1),1490,");
one('tests', /seat\('winter',2,2\),(1390|1990),/, "seat('winter',2,2),1990,");
const description = "Join us for a 6–8-hour guided 4x4 adventure to Knik Glacier. Drive one of our expedition-ready Jeeps or ride as a passenger. From Anchorage, allow approximately 45 minutes of travel each way to and from the trailhead. From the trailhead, expect about one hour of off-road driving each way to the glacier lake, plus approximately an hour and a half exploring the frozen lake and walking among the icebergs, as conditions allow. We can stop along the way to pick up food and drinks if needed. Food and drinks are not included in this day trip.";
const previousDescription = "Join us for a 6–8-hour guided 4x4 adventure to Knik Glacier. Drive one of our expedition-ready Jeeps or ride as a passenger. Expect about an hour of driving each way and around an hour and a half exploring the frozen glacier lake and walking among the icebergs, as conditions allow. We can stop along the way to pick up food and drinks if needed. Food and drinks are not included in this day trip.";
const oldDescription = {
 experiences: "Explore Knik Glacier in an expedition-ready Jeep Gladiator. Drive one of our rigs or ride with an experienced guide. Experience frozen icebergs, incredible glacier scenery, a hot lunch, and warm beverages.",
 packages: "Take a guided winter expedition through Alaska's backcountry to the Knik Glacier. Drive one of our expedition rigs or ride along and experience one of Alaska's most incredible winter destinations.",
 itinerary: "Drive or ride in an AOE Jeep on the guided off-road journey toward Knik Glacier. Explore the glacier area with hot lunch and warm drinks, as conditions allow.",
 card: "Drive an AOE Jeep or ride as a passenger. Includes a hot lunch and warm drinks."
};
function copy(key, before, after, prior) {
  const options = [before,prior].filter(Boolean);
  const present = options.filter(s=>next[key].includes(s));
  if(present.length===0 && next[key].includes(after)) return;
  if(present.length!==1 || next[key].split(present[0]).length!==2) throw new Error('Unexpected description in '+files[key]+'; no files written.');
  next[key] = next[key].replace(present[0],()=>after);
}
const q = JSON.stringify;
copy('experiences', '"durationHours": 8,\n    "pricingType": "driverPassenger",','"duration": "6–8 hours",\n    "pricingType": "driverPassenger",');
copy('experiences', '"description": '+q(oldDescription.experiences)+',', '"description": '+q(description)+',', '"description": '+q(previousDescription)+',');
copy('packages', 'name: "Winter Knik Glacier Experience",\n    duration: "Full Day",', 'name: "Winter Knik Glacier Experience",\n    duration: "6–8 hours",');
copy('packages', q(oldDescription.packages)+',', q(description)+',', q(previousDescription)+',');
copy('packages', '"Full-day guided Knik Glacier expedition",', '"6–8-hour guided Knik Glacier expedition",');
copy('planner', 'description = '+q(oldDescription.itinerary)+';', 'description = '+q(description)+';', 'description = '+q(previousDescription)+';');
copy('planner', '>'+oldDescription.card+'</span>', '>'+description+'</span>', '>'+previousDescription+'</span>');
for(const key of Object.keys(files)) if(originals[key].includes('\r\n')) next[key]=next[key].replace(/\n/g,'\r\n');
if(Object.keys(files).every(key=>next[key]===originals[key])) {console.log('Already installed.');process.exit(0);}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'aoe-knik-seat-rates-'));
for(const [key,file] of Object.entries(files)) {
  const dest=path.join(backup,file); fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest, originals[key]);
}
for(const [key,file] of Object.entries(files)) if(next[key]!==originals[key]) fs.writeFileSync(file,next[key]);
console.log('Knik driver: $995; passenger: $495. Updated 6–8-hour day-trip description with Anchorage and trailhead drive times. Backup: '+backup);
console.log('Run node scripts/test-day-trip-rates.mjs, npm run build, then npm run dev. Nothing deployed.');
