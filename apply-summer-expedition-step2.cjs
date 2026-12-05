// Local-only patch. Run from the AOE repository root with Node.js.
const fs = require('node:fs');
const path = require('node:path');
const page = 'src/pages/PlanYourTrip.jsx';
const flow = 'src/components/GuidedAddOnFlow.jsx';
const marker = 'AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V1';
const originals = Object.fromEntries([page, flow].map(file => [file, fs.readFileSync(file, 'utf8')]));
if ([page, flow].every(file => originals[file].includes(marker))) {
  console.log('Summer Step 2 update already applied.'); process.exit(0);
}
if ([page, flow].some(file => originals[file].includes(marker))) throw new Error('Partial update detected. Restore the backups before running again.');
let p = originals[page].replace(/\r\n/g, '\n');
let f = originals[flow].replace(/\r\n/g, '\n');
function replaceOnce(source, before, after) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error('Expected exactly one match; no files changed: ' + before.slice(0, 120));
  return source.slice(0, first) + after + source.slice(first + before.length);
}
// Restrict all visible changes to summer multi-day expeditions.
p = replaceOnce(p, '  const isSummerDayTrip = dayTripOnly && tripSeason === "summer";', '  const isSummerDayTrip = dayTripOnly && tripSeason === "summer";\n  const summerOffroadIncluded = !dayTripOnly && tripSeason === "summer";');
p = replaceOnce(p, 'Step 2 — Build Your Alaska Adventure\n', '{summerOffroadIncluded ? "Step 2 — Customize Your Expedition" : "Step 2 — Build Your Alaska Adventure"}\n');
p = replaceOnce(p, '{dayTripOnly ? "Build Your Day Trip" : "Build Your Expedition"}', '{summerOffroadIncluded ? "Your Off-Road Adventure Starts Here" : dayTripOnly ? "Build Your Day Trip" : "Build Your Expedition"}');
p = replaceOnce(p, ': "Choose how you would like to spend your adventure days."}', ': summerOffroadIncluded\n                      ? "Every summer expedition is built around guided off-road trails, backcountry camping and exploring Alaska."\n                      : "Choose how you would like to spend your adventure days."}');
p = replaceOnce(p, '              {/* AVAILABLE ADVENTURE DAYS: separates primary expedition from add-ons */}', `              {summerOffroadIncluded && (
                <section className="mb-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5" aria-label="Included summer expedition">
                  <h2 className="text-lg font-extrabold text-emerald-200">✓ Your Off-Road Expedition Is Already Included</h2>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-neutral-200">
                    <span>✓ Guided off-road trails</span><span>✓ Backcountry camping</span>
                    <span>✓ Exploring remote Alaska</span><span>✓ Personalized itinerary</span>
                  </div>
                  <p className="mt-3 text-sm text-neutral-300">We plan trails and overnight stops around your route, weather and conditions, with lodging along the way as needed.</p>
                </section>
              )}
              {/* AVAILABLE ADVENTURE DAYS: separates primary expedition from add-ons */}`);
p = replaceOnce(p, '        Available Adventure Days\n', '        {summerOffroadIncluded ? "Optional Excursion Days" : "Available Adventure Days"}\n');
p = replaceOnce(p, ': "Use these days for guided Jeep wheeling or optional Alaska excursions."}', ': summerOffroadIncluded\n              ? "Add local excursions to your off-road itinerary if you wish. No add-ons are required."\n              : "Use these days for guided Jeep wheeling or optional Alaska excursions."}');
p = replaceOnce(p, '        Adventure days scheduled\n', '        {summerOffroadIncluded ? "Excursion days selected" : "Adventure days scheduled"}\n');
p = replaceOnce(p, '      All available adventure days are scheduled. Remove an optional excursion or extend your trip to add another.', '      {summerOffroadIncluded ? "All optional excursion slots are filled. Remove an excursion or extend your trip to add another. Your off-road expedition is still included." : "All available adventure days are scheduled. Remove an optional excursion or extend your trip to add another."}');
p = replaceOnce(p, '{visibleExperiences.length === 0 && (', '{visibleExperiences.length === 0 && !summerOffroadIncluded && (');
p = replaceOnce(p, '{`${selectedExperiences.length} adventure${selectedExperiences.length !== 1 ? "s" : ""} selected`}', '{summerOffroadIncluded ? `Off-road expedition included · ${selectedPartnerExperiences.length} excursion${selectedPartnerExperiences.length !== 1 ? "s" : ""} selected` : `${selectedExperiences.length} adventure${selectedExperiences.length !== 1 ? "s" : ""} selected`}');
p = replaceOnce(p, '? "See Available Adventures →"', '? summerOffroadIncluded ? "Customize Your Expedition →" : "See Available Adventures →"');

// This component is only used for multi-day trips. Keep winter text intact.
f = replaceOnce(f, '  const [path, setPath]', '  const isSummer = season === "summer";\n  const excursionImage = items.find(item => item.category === "helicopter" && item.image)?.image || items.find(item => item.image)?.image;\n  const [path, setPath]');
f = replaceOnce(f, '<h2 className="text-2xl font-extrabold text-white sm:text-3xl">Would you like to add other Alaska excursions along the way, or just go wheeling?</h2>', `<h2 className="text-2xl font-extrabold text-white sm:text-3xl">{isSummer ? "Want to add more adventure?" : "Would you like to add other Alaska excursions along the way, or just go wheeling?"}</h2>
        {isSummer && <p className="mt-2 text-sm text-neutral-300">We'll incorporate optional excursions into your off-road itinerary along the way.</p>}`);
f = replaceOnce(f, '<span className="block text-lg font-extrabold text-white">Just go wheeling</span>', `{isSummer && <img src="/images/guidedday1.png" alt="Alaska guided off-road adventure" loading="lazy" className="mb-4 aspect-video w-full rounded-xl object-cover" />}
            <span className="block text-lg font-extrabold text-white">{isSummer ? "Off-Road Expedition Only" : "Just go wheeling"}</span>`);
f = replaceOnce(f, 'Spend your available days exploring Alaska in our Jeeps.', '{isSummer ? "Hit the trails, camp in the backcountry and explore Alaska. No additional excursions needed." : "Spend your available days exploring Alaska in our Jeeps."}');
f = replaceOnce(f, 'Choose wheeling →', '{isSummer ? "Keep It Off-Road →" : "Choose wheeling →"}');
f = replaceOnce(f, '<span className="block text-lg font-extrabold text-white">Explore other Alaska excursions</span>', `{isSummer && excursionImage && <img src={excursionImage} alt="Optional Alaska excursion" loading="lazy" className="mb-4 aspect-video w-full rounded-xl object-cover" />}
            <span className="block text-lg font-extrabold text-white">{isSummer ? "Off-Road + Excursions" : "Explore other Alaska excursions"}</span>`);
f = replaceOnce(f, 'Browse excursions available during your trip.', '{isSummer ? "The same off-road adventure, with additional Alaska experiences built into your trip." : "Browse excursions available during your trip."}');
f = replaceOnce(f, 'Explore excursions →', '{isSummer ? "Explore Add-Ons →" : "Explore excursions →"}');
f = replaceOnce(f, '{path === "wheeling" ? "✓ Wheeling only" : "✓ Add-on excursions"}', '{isSummer ? (path === "wheeling" ? "✓ Off-road expedition only" : "✓ Off-road expedition + optional excursions") : (path === "wheeling" ? "✓ Wheeling only" : "✓ Add-on excursions")}');
f = replaceOnce(f, 'Your available days will be focused on guided Jeep wheeling.', '{isSummer ? "Your itinerary will focus on guided off-road trails, camping and exploring Alaska." : "Your available days will be focused on guided Jeep wheeling."}');
f = replaceOnce(f, '{selectedTours.length} of {maxAddOns} optional adventure days', '{selectedTours.length} of {maxAddOns} {isSummer ? "optional excursion days" : "optional adventure days"}');
f = replaceOnce(f, 'You have {remaining} optional adventure {remaining === 1 ? "day" : "days"} remaining.', 'You have {remaining} optional {isSummer ? "excursion" : "adventure"} {remaining === 1 ? "day" : "days"} remaining.');
f = replaceOnce(f, '"All optional adventure days have been assigned."', '(isSummer ? "All optional excursion slots are filled. Your off-road expedition is included." : "All optional adventure days have been assigned.")');

// Verify all replacements before writing either file. Backup originals outside src.
const backup = path.join('backups', 'summer-step2-' + new Date().toISOString().replace(/[:.]/g, '-'));
for (const file of [page, flow]) {
  const dest = path.join(backup, file);
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  fs.writeFileSync(dest, originals[file]);
}
fs.writeFileSync(page, '// ' + marker + '\n' + p);
fs.writeFileSync(flow, '// ' + marker + '\n' + f);
console.log('Updated summer multi-day Step 2 in both files.');
console.log('Originals backed up in: ' + backup);
console.log('Run npm run build, then npm run dev to preview. No Git commands or deployment were run.');
