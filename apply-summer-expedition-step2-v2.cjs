// AOE summer multi-day Step 2 refinement. Run from repository root.
// Requires the previously installed V1 summer Step 2 update. No Git or deploy commands.
const fs = require('node:fs');
const path = require('node:path');
const page = 'src/pages/PlanYourTrip.jsx';
const flow = 'src/components/GuidedAddOnFlow.jsx';
const v1 = 'AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V1';
const v2 = 'AOE_SUMMER_STEP2_OFFROAD_INCLUDED_V2';
const files = [page, flow];
const originals = Object.fromEntries(files.map(file => [file, fs.readFileSync(file, 'utf8')]));
if (files.every(file => originals[file].includes(v2))) {
  console.log('Summer Step 2 V2 already installed.'); process.exit(0);
}
if (files.some(file => originals[file].includes(v2))) throw new Error('Partial V2 detected; restore both files before retrying.');
if (!files.every(file => originals[file].includes(v1))) throw new Error('Both files must have the prior summer Step 2 V1 update. Nothing changed.');
let p = originals[page].replace(/\r\n/g, '\n');
let f = originals[flow].replace(/\r\n/g, '\n');
function once(source, before, after, label) {
  const pos = source.indexOf(before);
  if (pos < 0 || source.indexOf(before, pos + before.length) >= 0) throw new Error('Expected one match for ' + label + '. Nothing changed.');
  return source.slice(0, pos) + after + source.slice(pos + before.length);
}
function section(source, start, end, replacement, label) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  if (a < 0 || b < 0 || source.indexOf(start, a + start.length) >= 0) throw new Error('Could not locate ' + label + '. Nothing changed.');
  return source.slice(0, a) + replacement + source.slice(b);
}
// Move the exact existing off-road image into the green included-trip card.
p = section(p,
  '              {summerOffroadIncluded && (\n                <section',
  '              {/* AVAILABLE ADVENTURE DAYS: separates primary expedition from add-ons */}',
`              {summerOffroadIncluded && (
                <section className="mb-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5" aria-label="Included summer expedition">
                  <h2 className="text-xl font-extrabold text-emerald-200">✓ Your Off-Road Expedition Is Included</h2>
                  <div className="mt-4 grid items-center gap-5 md:grid-cols-2">
                    <img src="/images/guidedday1.png" alt="Guided off-road expedition through Alaska's backcountry" loading="lazy" className="aspect-video w-full rounded-xl object-cover" />
                    <div>
                      <p className="text-sm leading-relaxed text-neutral-200">Explore Alaska beyond the pavement. We plan guided trails, remote destinations and backcountry camping, with lodging along the way as needed.</p>
                      <div className="mt-4 grid gap-x-3 gap-y-2 text-sm text-neutral-200 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                        <span>✓ Guided off-road trails</span>
                        <span>✓ Backcountry camping</span>
                        <span>✓ Remote Alaska exploration</span>
                        <span>✓ Personalized itinerary</span>
                      </div>
                    </div>
                  </div>
                </section>
              )}
`, 'included expedition card');
// Preserve all pricing/selection logic and all winter copy.
f = once(f, 'const readyForPhotography = path === "wheeling" || (path === "explore" && (!canChoose || nextChoice === "done"));', 'const readyForPhotography = (isSummer && !path) || path === "wheeling" || (path === "explore" && (!canChoose || nextChoice === "done"));', 'photo availability');
f = once(f, '    setPath("wheeling");', '    setPath(isSummer ? "" : "wheeling");', 'clear optional excursions');
f = once(f, 'We\'ll incorporate optional excursions into your off-road itinerary along the way.', 'Add local Alaska excursions to your off-road expedition. We’ll incorporate them into your itinerary along the way.', 'optional heading copy');
// Replace the two-choice layout with one optional summer card. Keep winter card markup unchanged.
const choicesStart = '      {/* QUESTION 1: compact choices, deliberately no photos */}';
const choicesEnd = '      {path && (';
const a = f.indexOf(choicesStart), b = f.indexOf(choicesEnd, a);
if (a < 0 || b < 0) throw new Error('Cannot locate choice cards. Nothing changed.');
let winter = f.slice(a,b);
winter = once(winter, '{!path && (', '{!isSummer && !path && (', 'winter choice condition');
// Original winter behavior, no summer image or obsolete summer-only labels.
winter = winter.replace(/^\s*\{isSummer && <img src="\/images\/guidedday1\.png"[^\n]*\/>\}\n/m, '');
winter = winter.replace(/^\s*\{isSummer && excursionImage && <img[^\n]*\/>\}\n/m, '');
const summer = `      {isSummer && !path && (
        canChoose ? (
          <button type="button" onClick={() => { setPath("explore"); setNextChoice("choose"); }} className="flex w-full flex-col gap-4 rounded-2xl border border-white/25 bg-neutral-950 p-4 text-left transition hover:border-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 sm:flex-row sm:items-center sm:p-5">
            {excursionImage && <img src={excursionImage} alt="Optional local Alaska excursion" loading="lazy" className="aspect-video w-full rounded-xl object-cover sm:w-2/5" />}
            <span className="flex-1">
              <span className="block text-lg font-extrabold text-white">Explore Local Excursions</span>
              <span className="mt-2 block text-sm text-neutral-300">Discover additional Alaska experiences to add to your off-road itinerary.</span>
              <span className="mt-4 block text-sm font-bold text-orange-300">Explore Add-Ons →</span>
            </span>
          </button>
        ) : (
          <p className="rounded-xl border border-white/15 bg-neutral-950/80 p-4 text-sm text-neutral-300">No additional excursions are available for these dates. Your off-road expedition is included.</p>
        )
      )}

`;
f = f.slice(0,a) + winter + summer + f.slice(b);
// Let guests undo optional tours without accidentally hiding selected tours.
f = once(f,
  '<button type="button" onClick={() => { setPath(""); setCategoryId(""); setNextChoice("choose"); }} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-orange-200 hover:bg-white/10">Change my answer</button>',
  '<button type="button" onClick={() => { if (isSummer) { if (selectedTours.length && !window.confirm("Remove all selected local excursions? Your off-road expedition will remain included.")) return; chooseWheeling(); } else { setPath(""); setCategoryId(""); setNextChoice("choose"); } }} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-orange-200 hover:bg-white/10">{isSummer ? (selectedTours.length ? "Remove all excursions" : "Close excursions") : "Change my answer"}</button>',
  'change excursion choice');
// Keep professional photography available even for guests who add no excursions.
// The existing photography UI is reused, but in summer it sits outside the excursion section.
const photoStart = '          {/* Optional question only AFTER the excursion choices have finished. */}';
const photoEnd = '          {readyForPhotography && (\n            <button type="button" onClick={onFinish}';
const pa = f.indexOf(photoStart), pb = f.indexOf(photoEnd, pa);
if (pa < 0 || pb < 0) throw new Error('Could not locate photography UI. Nothing changed.');
const photoBlock = f.slice(pa,pb);
const photoInnerStart = photoBlock.indexOf('          {readyForPhotography && photographyItems.length > 0 && (');
const photoInnerEnd = photoBlock.lastIndexOf('          )}');
if (photoInnerStart < 0 || photoInnerEnd < 0) throw new Error('Photography block structure differs. Nothing changed.');
const photoJsx = photoBlock.slice(photoInnerStart + '          {readyForPhotography && photographyItems.length > 0 && ('.length, photoInnerEnd).trim();
f = f.slice(0,pa) + '          {!isSummer && photographyPanel}\n\n' + f.slice(pb);
f = once(f, '  return (\n    <section className="mt-6 space-y-5', `  const photographyPanel = readyForPhotography && photographyItems.length > 0 ? (\n    ${photoJsx}\n  ) : null;\n\n  return (\n    <>\n    <section className="mt-6 space-y-5`, 'extract existing photography panel');
f = once(f, '    </section>\n  );\n}', `    </section>
    {isSummer && photographyPanel && (
      !path && !selectedPhotographyId ? (
        <details className="mt-6 rounded-2xl border border-white/15 bg-neutral-900/35 p-4">
          <summary className="cursor-pointer text-sm font-bold text-white">Optional: Professional photography</summary>
          <div className="mt-3">{photographyPanel}</div>
        </details>
      ) : <div className="mt-6">{photographyPanel}</div>
    )}
    </>
  );
}`, 'separate summer photography panel');
// Existing sticky Continue button handles skipping excursions; keep the inner Continue for winter and active summer explorer.
// Validate before writing. Back up originals outside src.
const backup = path.join('backups','summer-step2-v2-' + new Date().toISOString().replace(/[:.]/g,'-'));
for (const file of files) {
  const dest = path.join(backup,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,originals[file]);
}
fs.writeFileSync(page,'// ' + v2 + '\n' + p);
fs.writeFileSync(flow,'// ' + v2 + '\n' + f);
console.log('Summer Step 2 V2 installed. Originals: ' + backup);
console.log('Run npm run build, then npm run dev. No deployment performed.');
