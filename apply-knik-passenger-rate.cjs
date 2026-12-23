// Run from the website root: node .\apply-knik-passenger-rate.cjs
// Updates only standalone winter Knik rates and priced artwork references.
const fs = require('node:fs');
const path = require('node:path');
const files = {
  rates: 'src/data/dayTripPricing.mjs',
  experiences: 'src/data/experiences.js',
  packages: 'src/data/packages.js',
  checkout: 'api/create-checkout-session.js',
  planner: 'src/pages/PlanYourTrip.jsx',
  tests: 'scripts/test-day-trip-rates.mjs'
};
const originals = Object.fromEntries(Object.entries(files).map(([k,p])=>[k,fs.readFileSync(p,'utf8')]));
const next = {...originals};
const marker = '// AOE_KNIK_PASSENGER_495_V1';
if (next.rates.includes(marker)) {
  console.log('Already installed. Check git diff and run the pricing tests.'); process.exit(0);
}
function one(key, pattern, replacement) {
  const re = typeof pattern === 'string' ? new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g') : new RegExp(pattern.source, 'g');
  const hits = [...next[key].matchAll(re)];
  if(hits.length!==1) throw new Error('Expected exactly one match in '+files[key]+': '+pattern+'; found '+hits.length+'. No files written.');
  next[key]=next[key].replace(re,replacement);
}
const oldPhoto = '/images/knik-winter-package.png';
const newPhoto = '/images/excursions/winterknik.jpg';
if(!fs.existsSync('public'+newPhoto)) throw new Error('Required existing image is missing: public'+newPhoto);
one('rates', /DAY_TRIP_PASSENGER_RATES = Object\.freeze\(\{ summer: 600, winter: (350|395|495) \}\)/,
    'DAY_TRIP_PASSENGER_RATES = Object.freeze({ summer: 600, winter: 495 })');
next.rates = marker+'\n'+next.rates;
const importedRate = 'DAY_TRIP_PASSENGER_RATES.winter';
for(const key of ['experiences','packages']) {
  if(!next[key].includes('DAY_TRIP_PASSENGER_RATES')) next[key]='import { DAY_TRIP_PASSENGER_RATES } from "./dayTripPricing.mjs";\n'+next[key];
}
one('experiences', /winterKnikPassenger: (350|395|495),/, 'winterKnikPassenger: '+importedRate+',');
one('experiences', /knikPassenger: (350|395|495),/, 'knikPassenger: '+importedRate+',');
one('experiences', /"passengerPrice": (350|395|495),/, '"passengerPrice": '+importedRate+',');
one('packages', /passengerPrice: (350|395|495),/, 'passengerPrice: '+importedRate+',');
one('packages', /priceLabel: "Drivers \$695 • Passengers \$(350|395|495)",/, 'priceLabel: "Drivers $695 • Passengers $" + '+importedRate+',');
if(!next.checkout.includes('DAY_TRIP_PASSENGER_RATES')) {
  one('checkout', /import \{dayTripSeatTotal,partnerDayTripPrice,partnerDayTripTransport\} from "\.\.\/src\/data\/dayTripPricing\.mjs";/,
    'import {dayTripSeatTotal,partnerDayTripPrice,partnerDayTripTransport,DAY_TRIP_PASSENGER_RATES} from "../src/data/dayTripPricing.mjs";');
}
one('checkout', /passengerPrice: (350|395|495),/, 'passengerPrice: '+importedRate+',');
// Replace the priced artwork everywhere it is currently referenced in the active catalogs and planner.
for(const key of ['experiences','packages','planner']) {
  if(!next[key].includes(oldPhoto)) throw new Error('Expected image reference missing in '+files[key]+'; no files written.');
  next[key]=next[key].split(oldPhoto).join(newPhoto);
}
next.experiences=next.experiences.replace(/"\/images\/excursions\/winterknik\.jpg",\s*"\/images\/excursions\/winterknik\.jpg"/g, '"'+newPhoto+'"');
// If a local carousel still includes the price-bearing PNG, replace that slide too.
next.planner=next.planner.replace(/"knik-winter-package\.png"/g,'"excursions/winterknik.jpg"');
// The installed carousel encodes filenames, so use a path-aware encoding to allow a subfolder.
if(next.planner.includes('"excursions/winterknik.jpg"')) next.planner=next.planner.replace('encodeURIComponent(photo)', 'photo.split("/").map(encodeURIComponent).join("/")');
one('tests', /seat\('winter',2,0\),(700|790|990),/, "seat('winter',2,0),990,");
one('tests', /seat\('winter',2,1\),(1045|1090|1190),/, "seat('winter',2,1),1190,");
const backup=path.join('backups','knik-rate-'+new Date().toISOString().replace(/[:.]/g,'-'));
for(const [key,file] of Object.entries(files)) {
  const dest=path.join(backup,file); fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest, originals[key]);
}
for(const [key,file] of Object.entries(files)) if(next[key]!==originals[key]) fs.writeFileSync(file,next[key]);
console.log('Knik passenger seat: $495. Driver: unchanged ($695). Backup: '+backup);
console.log('Run node scripts/test-day-trip-rates.mjs, npm run build, then npm run dev. Nothing deployed.');
