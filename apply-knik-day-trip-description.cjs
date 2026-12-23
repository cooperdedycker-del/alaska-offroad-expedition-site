// Run from the website root: node .\apply-knik-day-trip-description.cjs
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const description = "Join us for a 6–8-hour guided 4x4 adventure to Knik Glacier. Drive one of our expedition-ready Jeeps or ride as a passenger. Expect about an hour of driving each way and around an hour and a half exploring the frozen glacier lake and walking among the icebergs, as conditions allow. We can stop along the way to pick up food and drinks if needed. Food and drinks are not included in this day trip.";
const files = {
  experiences: 'src/data/experiences.js',
  packages: 'src/data/packages.js',
  planner: 'src/pages/PlanYourTrip.jsx'
};
const originals = Object.fromEntries(Object.entries(files).map(([k,p])=>[k,fs.readFileSync(p,'utf8')]));
const next = Object.fromEntries(Object.entries(originals).map(([k,s])=>[k,s.replace(/\r\n/g,'\n')]));
const quoted = JSON.stringify(description);
function replace(key, before, after) {
  const count = next[key].split(before).length - 1;
  if (count === 0 && next[key].includes(after)) return;
  if (count !== 1) throw new Error('Unexpected source in ' + files[key] + ': ' + before + '. No files written.');
  next[key] = next[key].replace(before, () => after);
}
replace('experiences', '"durationHours": 8,\n    "pricingType": "driverPassenger",', '"duration": "6–8 hours",\n    "pricingType": "driverPassenger",');
replace('experiences', '"description": "Explore Knik Glacier in an expedition-ready Jeep Gladiator. Drive one of our rigs or ride with an experienced guide. Experience frozen icebergs, incredible glacier scenery, a hot lunch, and warm beverages.",', '"description": ' + quoted + ',');
replace('packages', 'name: "Winter Knik Glacier Experience",\n    duration: "Full Day",', 'name: "Winter Knik Glacier Experience",\n    duration: "6–8 hours",');
replace('packages', '"Take a guided winter expedition through Alaska\'s backcountry to the Knik Glacier. Drive one of our expedition rigs or ride along and experience one of Alaska\'s most incredible winter destinations.",', quoted + ',');
replace('packages', '"Full-day guided Knik Glacier expedition",', '"6–8-hour guided Knik Glacier expedition",');
replace('planner', 'description = "Drive or ride in an AOE Jeep on the guided off-road journey toward Knik Glacier. Explore the glacier area with hot lunch and warm drinks, as conditions allow.";', 'description = ' + quoted + ';');
replace('planner', 'Drive an AOE Jeep or ride as a passenger. Includes a hot lunch and warm drinks.', description);
for (const key of Object.keys(files)) {
  if (originals[key].includes('\r\n')) next[key] = next[key].replace(/\n/g,'\r\n');
}
const changed = Object.keys(files).filter(key => next[key] !== originals[key]);
if (!changed.length) { console.log('Knik day-trip description already installed.'); process.exit(0); }
const backup = fs.mkdtempSync(path.join(os.tmpdir(),'aoe-knik-description-'));
for (const key of changed) {
  const dest = path.join(backup, files[key]);
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  fs.writeFileSync(dest, originals[key]);
}
for (const key of changed) fs.writeFileSync(files[key], next[key]);
console.log('Updated standalone Knik Glacier descriptions and duration. Multi-day meal inclusions, pricing and photos unchanged.');
console.log('Backup: ' + backup);
console.log('Run npm run build, then npm run dev. Nothing deployed.');
