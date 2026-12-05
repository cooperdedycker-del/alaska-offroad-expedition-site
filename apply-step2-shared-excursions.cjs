const fs = require('fs');
const path = require('path');
const flowPath = 'src/components/GuidedAddOnFlow.jsx';
const catalogPath = 'src/data/addOnCatalog.js';
const originalFlow = fs.readFileSync(flowPath, 'utf8');
const originalCatalog = fs.readFileSync(catalogPath, 'utf8');
let flow = originalFlow, catalog = originalCatalog;
function replaceOnce(source, from, to) {
  if (source.split(from).length !== 2) throw new Error('Expected exactly one match: ' + from.slice(0, 100));
  return source.replace(from, () => to);
}
if (flow.includes('AOE_SHARED_STEP2_EXCURSIONS_V3')) { console.log('Already updated.'); process.exit(0); }
// Both seasons use the summer excursion presentation; season still selects actual groups.
flow = replaceOnce(flow, 'const isSummer = season === "summer";', 'const isSummer = true; // Shared presentation only; actual excursion groups remain season-filtered.');
flow = replaceOnce(flow, 'const photographyPanel = readyForPhotography && photographyItems.length > 0 ? (', 'const photographyPanel = photographyItems.length > 0 ? (');
const start = flow.indexOf('    {isSummer && photographyPanel && (');
const end = flow.indexOf('\n    </>', start);
if (start < 0 || end < 0) throw new Error('Photography placement not recognized. No changes written.');
flow = flow.slice(0,start) + flow.slice(end);
flow = replaceOnce(flow, '    <section className="mt-6 space-y-5', `    {photographyPanel && (
      <details open={selectedPhotographyId ? true : undefined} className="mt-5 rounded-2xl border border-white/15 bg-neutral-900/35 p-4">
        <summary className="cursor-pointer text-base font-extrabold text-white">Add Professional Photography (Optional)</summary>
        <p className="mt-2 text-sm text-neutral-400">Capture your Alaska adventure with a professional photographer. No additional adventure day required.</p>
        <div className="mt-3">{photographyPanel}</div>
      </details>
    )}
    <section className="mt-6 space-y-5`);
// Keep the default selection clear, but allow the customer to collapse the panel.
flow = flow.replace('open={selectedPhotographyId ? true : undefined}', '');
flow = replaceOnce(flow, '    "donna-knik-intimate",\n    "donna-knik-adventure",\n    "donna-knik-ultimate",', '    "donna-knik-ultimate",\n    "donna-knik-adventure",\n    "donna-knik-intimate",');
flow = replaceOnce(flow, 'Your $500 photography deposit is collected at checkout', 'Your $500 photography deposit is collected at checkout');
flow = '// AOE_SHARED_STEP2_EXCURSIONS_V3\n' + flow;
// Change the authoritative catalog, which is shared by the browser and checkout.
// Preserve IDs and other seasonal photography availability. Ensure the existing $500 deposit contract is consistent.
for (const id of ['donna-knik-intimate','donna-knik-adventure','donna-knik-ultimate']) {
  const marker = new RegExp('"id"\\s*:\\s*"'+id+'"');
  const match = marker.exec(catalog);
  if (!match) throw new Error('Missing catalog entry: '+id);
  const start = match.index;
  const stop = catalog.indexOf('\n  }', start);
  if (stop < 0) throw new Error('Catalog entry end not found: '+id);
  let entry = catalog.slice(start,stop);
  if (id === 'donna-knik-ultimate') {
    entry = entry.replace(/"season"\s*:\s*"[^"]+"/, '"season": "year-round"');
    entry = entry.replace(/"availableMonths"\s*:\s*\[[\s\S]*?\]/, '"availableMonths": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]');
    entry = entry.replace('Guided winter off-road Jeep expedition','Guided off-road Jeep expedition');
    entry = entry.replace('Hot lunch and warm drinks during the glacier excursion','Seasonal scenery and personalized photo stops');
    if (!/"season": "year-round"/.test(entry)) throw new Error('Could not update photography season');
  }
  if (!/"bookingMode"\s*:/.test(entry)) throw new Error('Missing booking mode: '+id);
  entry = entry.replace(/"bookingMode"\s*:\s*"[^"]+"/, '"bookingMode": "deposit"');
  if (/"photographyDepositDollars"\s*:/.test(entry)) entry = entry.replace(/"photographyDepositDollars"\s*:\s*\d+(?:\.\d+)?/, '"photographyDepositDollars": 500');
  else entry = entry.replace(/("bookingMode"\s*:\s*"deposit",)/, '$1\n    "photographyDepositDollars": 500,');
  catalog = catalog.slice(0,start)+entry+catalog.slice(stop);
}
// Save only after all edits validate. No git or deployment commands.
const backup = path.join('backups','shared-step2-'+new Date().toISOString().replace(/[:.]/g,'-'));
for (const [file, content] of [[flowPath,originalFlow],[catalogPath,originalCatalog]]) {
  const dest = path.join(backup,file); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,content);
}
fs.writeFileSync(flowPath,flow); fs.writeFileSync(catalogPath,catalog);
console.log('Updated shared excursion layout and photography catalog. Backup: '+backup);
console.log('Run npm run build, then npm run dev. No deployment performed.');
