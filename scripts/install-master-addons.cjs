/**
 * One-time AOE master add-on catalog migration.
 * Local-only: no GitHub calls, no deployments, no credentials.
 * Reads the LOCAL src/data/experiences.js and snapshots partner listings once
 * into src/data/addOnCatalog.js. Then connects the current website to it.
 *
 * Usage: node scripts/install-master-addons.cjs --check
 *        node scripts/install-master-addons.cjs --apply
 */
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const cwd = process.cwd();
const root = path.resolve(__dirname, '..');
const mode = process.argv[2];
const MARK = 'AOE_MASTER_ADDONS_MIGRATION_V1';

function fail(message) { console.error(`\nSTOPPED — ${message}`); process.exitCode = 1; }
function read(file) { const p=path.join(root,file); if (!fs.existsSync(p)) throw new Error(`Missing ${file}`); return fs.readFileSync(p,'utf8'); }
function exactlyOnce(s, from, to, name) {
  const n=s.split(from).length-1;
  if(n !== 1) throw new Error(`${name}: expected one matching location; found ${n}. No files changed. Your local version needs a tailored patch.`);
  return s.replace(from,to);
}
function changed(s, phrase, file) { if(!s.includes(phrase)) throw new Error(`${file}: missing the expected section. No files changed.`); }
function normalize(x) {
  const output = JSON.parse(JSON.stringify(x));
  const legacyPrice = Number(x.price);
  const legacyUnit = x.priceType;
  // The local catalog may have been patched without the old published-price shim.
  // Recover a valid old provider price BEFORE removing duplicate fields.
  if (!(Number(output.publishedBasePrice)>0) && Number.isFinite(legacyPrice) && legacyPrice>0 &&
      ['perPerson','perVehicle','perCharter','perNight'].includes(legacyUnit)) {
    output.publishedBasePrice=legacyPrice;
    output.publishedPriceUnit=legacyUnit;
  }
  // These values were calculated or inherited in the old catalog. Do not keep
  // duplicate price fields that could disagree with publishedBasePrice.
  for (const key of ['displayPrice','price','priceType','priceVerifiedOn']) delete output[key];
  output.active = output.active !== false;
  output.tripBuilder = output.tripBuilder !== false;
  output.requiresConfirmation = true;
  output.bookingMode = output.bookingMode || 'inquiry';
  if (!(Number(output.publishedBasePrice)>0)) output.publishedBasePrice = null;
  if (!['perPerson','perVehicle','perCharter','perNight'].includes(output.publishedPriceUnit)) output.publishedPriceUnit = null;
  return output;
}
async function createCatalog(experiencesSource) {
  // Import from the local project to preserve all existing partner records,
  // including dynamically appended ones and local pricing corrections.
  const modulePath=path.join(root,'src/data/experiences.js');
  const uri = pathToFileURL(modulePath).href + '?masterAddonsMigration=' + Date.now();
  let imported;
  try { imported = await import(uri); }
  catch(e) { throw new Error(`Cannot load your local experiences.js: ${e.message}. No files changed.`); }
  if (!Array.isArray(imported.experiences)) throw new Error('experiences.js does not export an experiences array.');
  const oldPartners=imported.experiences.filter(x=>x && x.id && x.operator !== 'AOE' && x.category !== 'partner-information');
  if(oldPartners.length < 5) throw new Error(`Found only ${oldPartners.length} partner listings. Refusing a possibly incomplete catalog migration.`);
  const ids = new Set();
  const hidden = new Set(['outbound-chugach-explorer','outbound-scenic-sampler','outbound-glacier-trekking']);
  const partners=oldPartners.map(x=>{
    if(ids.has(x.id)) throw new Error(`Duplicate partner ID ${x.id}`);
    ids.add(x.id);
    const v=normalize(x);
    // Original code sometimes force-enabled partner listings at runtime.
    // Respect explicitly disabled records from their underlying source instead.
    const quotedId = JSON.stringify(x.id);
    const start = experiencesSource.indexOf('"id": ' + quotedId);
    const finish = start < 0 ? -1 : experiencesSource.indexOf('\n  },',start);
    if(start >= 0 && finish > start){
      const literal=experiencesSource.slice(start,finish);
      if(/"active"\s*:\s*false/.test(literal)) v.active=false;
    }
    // Keep the three previously approved Outbound Heli choices.
    if (['outboundHeli','outbound-knik-explorer','outbound-ice-climbing'].includes(v.id)) v.active=true;
    if (hidden.has(v.id)) v.active=false;
    return v;
  });
  let photoPackages=[];
  try {
    const local=await import(pathToFileURL(path.join(root,'src/data/elopementPackages.js')).href);
    if(Array.isArray(local.elopementPackages)) photoPackages=local.elopementPackages;
  } catch (error) {
    throw new Error(`Could not read Donna's local package file: ${error.message}`);
  }
  if(photoPackages.length < 1) throw new Error('Donna photography packages were not found. No files changed.');
  const photography=photoPackages.map(pkg=>{
    const id='donna-'+pkg.id;
    if(ids.has(id)) throw new Error(`Duplicate photography ID ${id}`);
    ids.add(id);
    return {
      id,
      kind:'photography',
      name:pkg.name,
      operator:'Donna Lobman Photography',
      category:'photography',
      season:'winter',
      availableMonths:[11,12,1,2],
      active:true,
      tripBuilder:true,
      bookingMode:'inquiry',
      requiresConfirmation:true,
      publishedBasePrice:null,
      publishedPriceUnit:null,
      image:'/images/excursions/winterknik.jpg',
      tagline:pkg.tagline || '',
      photographyProposal:pkg.photographyProposal || 'Coverage and pricing subject to Donna’s confirmation',
      description:pkg.summary || '',
      includesAOE:pkg.includesAOE || [],
      status:pkg.status || 'Custom quote — photographer availability pending',
    };
  });
  const entries=[...partners,...photography];
  const banner = `// AOE MASTER ADD-ON CATALOG — EDIT THIS ONE FILE.\n// This catalog is the single source of truth for partner listings and Donna's photography.\n// Add a new object, change an existing record, or set active:false to hide one.\n// Prices: publishedBasePrice = PROVIDER price (before the site's shared 5% markup).\n// publishedPriceUnit: perPerson / perVehicle / perCharter / perNight.\n// For unpriced activities: publishedBasePrice:null. For quote-only: bookingMode:'quoteOnly'.\n// You can edit name, description, image, category, season, availableMonths, active,\n// publishedBasePrice, publishedPriceUnit, priceUnitLabel, summerPath, winterPath here.\n// Do NOT change IDs after customers have selected them or booked trips.\n// Multi-day expedition prices are intentionally separate and untouched.\n// Photography entries are inquiry-only and do not consume an expedition day.\n\n`;
  const src=banner+'export const MASTER_ADD_ONS = '+JSON.stringify(entries,null,2)+';\n\n'+
    `export const photographyAddOns = MASTER_ADD_ONS.filter(x => x.kind === 'photography' && x.active !== false);\n`+
    `export const partnerAddOnCatalog = MASTER_ADD_ONS.filter(x => x.kind !== 'photography' && x.active !== false);\n`+
    `export const getMasterAddOn = id => MASTER_ADD_ONS.find(x => x.id === id && x.active !== false);\n`;
  return {src,partnerCount:partners.length,photoCount:photography.length};
}

function makePatches(source) {
  const patched={};
  let s=source['src/data/experiences.js'];
  if(s.includes(MARK)) throw new Error('Master catalog is already connected. Do not run the installer again; edit src/data/addOnCatalog.js directly.');
  if(!s.includes('export const experiences =') || !s.includes('getPartnerDisplayPrice')) throw new Error('experiences.js has unexpected layout.');
  s=exactlyOnce(s,'import { partnerMarkedUpUnitCents } from "./bookingPricing.mjs";',
    'import { partnerMarkedUpUnitCents } from "./bookingPricing.mjs";\nimport { MASTER_ADD_ONS } from "./addOnCatalog.js";','experiences catalog import');
  s+=`\n// ${MARK}: at runtime the single master file replaces ALL legacy partner rows.\n`+
   `// The earlier entries stay only to preserve older code; they no longer govern listings.\n`+
   `const finalAOEExperiences = experiences.filter(item => item.operator === "AOE");\n`+
   `const finalPartnerExperiences = MASTER_ADD_ONS.filter(item => item.kind !== "photography").map(item => ({\n`+
   `  ...item, displayPrice: getPartnerDisplayPrice(item)\n`+
   `}));\n`+
   `experiences.splice(0, experiences.length, ...finalAOEExperiences, ...finalPartnerExperiences);\n`;
  patched['src/data/experiences.js']=s;

  s=source['src/HomepageExperienceCatalog.jsx'];
  changed(s,'const visible = experiences.filter(','HomepageExperienceCatalog.jsx');
  s=exactlyOnce(s,'import { experiences, getPartnerPriceInfo } from "./data/experiences";',
    'import { experiences, getPartnerPriceInfo } from "./data/experiences";\nimport { photographyAddOns } from "./data/addOnCatalog.js";','homepage master import');
  s=exactlyOnce(s,'item.operator !== "AOE");','item.operator !== "AOE" && item.active !== false);','homepage visibility');
  const hook='        <div className="space-y-8">';
  const photographyMarkup=`        {photographyAddOns.length > 0 && (\n          <section className="mb-8 rounded-2xl border border-orange-400/30 bg-neutral-900/80 p-5">\n            <h3 className="text-xl font-extrabold text-white">Photography, Proposals &amp; Elopements</h3>\n            <p className="mt-2 text-sm text-neutral-300">Choose a photography experience to add to your multi-day trip. Final pricing and photographer availability are confirmed by custom quote.</p>\n            <div className="mt-4 grid gap-3 md:grid-cols-3">\n              {photographyAddOns.map(item => (\n                <article key={item.id} className="overflow-hidden rounded-xl border border-white/15 bg-neutral-950">\n                  {item.image && <img src={item.image} alt={item.name} loading="lazy" className="h-36 w-full object-cover" />}\n                  <div className="p-4">\n                    <h4 className="font-bold text-white">{item.name}</h4>\n                    <p className="mt-2 text-xs text-neutral-300">{item.description}</p>\n                    <a href={\`/plan-your-trip?photography=\${encodeURIComponent(item.id)}\`} className="mt-4 inline-block text-sm font-bold text-orange-200 hover:underline">Add to My Multi-Day Trip →</a>\n                  </div>\n                </article>\n              ))}\n            </div>\n          </section>\n        )}\n`;
  s=exactlyOnce(s,hook,photographyMarkup+hook,'homepage photography cards');
  // The old fixed link must also disappear when all Donna offerings are inactive.
  s=exactlyOnce(s,'        <a href="/elopements"',
    '        {photographyAddOns.length > 0 && (\n        <a href="/elopements"','hide Donna teaser if inactive');
  s=exactlyOnce(s,'        </a>\n        {photographyAddOns.length > 0 && (',
    '        </a>\n        )}\n        {photographyAddOns.length > 0 && (','close Donna teaser condition');

  patched['src/HomepageExperienceCatalog.jsx']=s;

  // The dedicated Donna page uses the same images as the homepage & Trip Builder.
  s=source['src/components/ElopementPackages.jsx'];
  s=exactlyOnce(s,'<img src="/images/excursions/winterknik.jpg" alt="Knik Glacier expedition scenery in winter"',
    '<img src={elopementPackages[0]?.image || "/images/excursions/winterknik.jpg"} alt="Knik Glacier expedition scenery in winter"','Donna page hero image');
  s=exactlyOnce(s,'            <article key={pkg.id} className="flex flex-col rounded-2xl border border-white/20 bg-neutral-950/80 p-5">',
    '            <article key={pkg.id} className="flex flex-col rounded-2xl border border-white/20 bg-neutral-950/80 p-5">\n              {pkg.image && <img src={pkg.image} alt={pkg.name} loading="lazy" className="mb-4 h-36 w-full rounded-xl object-cover" />}','Donna per-package images');
  patched['src/components/ElopementPackages.jsx']=s;

  s=source['src/pages/PlanYourTrip.jsx'];
  changed(s,'const needsCustomQuote =','PlanYourTrip.jsx');
  changed(s,'const quoteSummary = [','PlanYourTrip.jsx');
  changed(s,'<SummerAddOnExplorer items={partnerAddOns}','PlanYourTrip.jsx');
  s=exactlyOnce(s,'import TripQuoteModal from "../components/TripQuoteModal";',
    'import TripQuoteModal from "../components/TripQuoteModal";\nimport { photographyAddOns } from "../data/addOnCatalog.js";','trip builder master import');
  s=exactlyOnce(s,'  const [trailLevel, setTrailLevel] = useState("");',
    '  const [trailLevel, setTrailLevel] = useState("");\n  const [selectedPhotographyId, setSelectedPhotographyId] = useState(() => new URLSearchParams(window.location.search).get("photography") || "");','photography state');
  s=exactlyOnce(s,'        if (typeof d.selectedExperience === "string") setSelectedExperience(d.selectedExperience);',
    '        if (typeof d.selectedExperience === "string") setSelectedExperience(d.selectedExperience);\n        if (typeof d.selectedPhotographyId === "string" && photographyAddOns.some(p => p.id === d.selectedPhotographyId)) setSelectedPhotographyId(d.selectedPhotographyId);','restore photography choice');
  s=exactlyOnce(s,'        selectedExperience, selectedExperiences,\n      },','        selectedExperience, selectedExperiences, selectedPhotographyId,\n      },','save photography choice');
  s=exactlyOnce(s,'  selectedExperience, selectedExperiences]);','  selectedExperience, selectedExperiences, selectedPhotographyId]);','track photo draft changes');
  s=exactlyOnce(s,'  selectedExperiences.length || guestInfo.name?.trim()','  selectedExperiences.length || selectedPhotographyId || guestInfo.name?.trim()','booking progress');
  // A disabled listing must not appear in a MULTI-DAY picker either.
  s=exactlyOnce(s,'    if (dayTripOnly && (experience.active === false || experience.tripBuilder === false)) return false;',
    '    if (experience.active === false || experience.tripBuilder === false) return false;','all-season active filter');
  // If a past browser draft contains a hidden tour, clear it on return.
  s=exactlyOnce(s,'const hasBookingProgress = Boolean(tripTypeSelected || arrivalDate || departureDate || step > 1 ||',
    `useEffect(() => {
  if (!draftReady) return;
  setSelectedExperiences(current => {
    const next=current.filter(id => id === SUMMER_OFFROAD_DAY_ID || experiences.some(ex => ex.id === id && ex.active !== false && ex.tripBuilder !== false));
    return next.length === current.length ? current : next;
  });
}, [draftReady]);

const hasBookingProgress = Boolean(tripTypeSelected || arrivalDate || departureDate || step > 1 ||`,
    'discard previously deactivated selections');
  // Prevent winter-specific photo selections being carried into summer/day trips.
  s=exactlyOnce(s,'const tripSeason = getOperatingSeason(arrivalDate);',
    `const tripSeason = getOperatingSeason(arrivalDate);
const photographyForTrip = photographyAddOns.filter(item => !arrivalDate || item.season === "year-round" ||
  (Array.isArray(item.availableMonths) && item.availableMonths.includes(Number(arrivalDate.slice(5,7)))));
useEffect(() => {
  if (selectedPhotographyId && (dayTripOnly || (arrivalDate && !photographyForTrip.some(x => x.id === selectedPhotographyId)))) {
    setSelectedPhotographyId("");
  }
}, [selectedPhotographyId, dayTripOnly, arrivalDate]);`,
    'date-specific photography choice');
  s=exactlyOnce(s,'  const needsCustomQuote = (dayTripOnly &&',
    '  const needsCustomQuote = Boolean(selectedPhotographyId) || selectedPartnerExperiences.some(x => x.bookingMode === "quoteOnly") || (dayTripOnly &&','photography/partner inquiry safety');
  const summaryLine='    `Experiences: ${quoteSelectedNames.length ? quoteSelectedNames.join("; ") : "None selected yet"}`,\n';
  s=exactlyOnce(s,summaryLine,summaryLine+'    `Photography / elopement: ${photographyAddOns.find(x => x.id === selectedPhotographyId)?.name || "Not selected"} — custom quote only`,\n','quote email photography');
  const explorerEnd='              )}\n              </>\n              {/* NO EXPERIENCES AVAILABLE */}';
  const photographyUI=`              )}\n              {!dayTripOnly && photographyForTrip.length > 0 && (\n                <section aria-label="Photography, Proposals and Elopements" className="mt-8 rounded-2xl border border-orange-400/30 bg-neutral-900/70 p-5">\n                  <h3 className="text-xl font-extrabold">Photography, Proposals &amp; Elopements</h3>\n                  <p className="mt-2 text-sm text-neutral-300">Optional additions to your expedition. These do not use another adventure day or add an unapproved charge. Donna's dates and photography pricing must be confirmed.</p>\n                  <div className="mt-4 grid gap-3 md:grid-cols-3">\n                    {photographyForTrip.map(item => (\n                      <button type="button" key={item.id} onClick={() => setSelectedPhotographyId(current => current === item.id ? "" : item.id)}\n                        aria-pressed={selectedPhotographyId === item.id}\n                        className={\`overflow-hidden rounded-xl border text-left transition hover:border-orange-300 \${selectedPhotographyId === item.id ? "border-orange-400 bg-orange-500/15" : "border-white/20 bg-neutral-950"}\`}>\n                        {item.image && <img src={item.image} alt="" loading="lazy" className="h-32 w-full object-cover" />}\n                        <span className="block p-4">\n                          <strong className="text-white">{item.name}</strong>\n                          <span className="mt-2 block text-xs text-neutral-300">{item.description}</span>\n                          <span className="mt-3 block text-xs font-semibold text-orange-200">{selectedPhotographyId === item.id ? "✓ Selected — Remove" : "Add — Custom Quote"}</span>\n                        </span>\n                      </button>\n                    ))}\n                  </div>\n                  {selectedPhotographyId && <p className="mt-4 text-xs font-semibold text-orange-200">Photography has been added to your request. Checkout will use a custom quote; no photography charge will be collected automatically.</p>}\n                </section>\n              )}\n              </>\n              {/* NO EXPERIENCES AVAILABLE */}`;
  s=exactlyOnce(s,explorerEnd,photographyUI,'multi-day photography picker');
  const guestField='    needsCustomQuote={needsCustomQuote} dayTripOnly={dayTripOnly}\n';
  s=exactlyOnce(s,guestField,'    needsCustomQuote={needsCustomQuote} dayTripOnly={dayTripOnly} selectedPhotographyId={selectedPhotographyId}\n','review selected photo');
  s=exactlyOnce(s,'  hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly}) {',
    '  hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly, selectedPhotographyId}) {','review photos prop');
  s=exactlyOnce(s,'Requested experiences: ${selectedExperiences.join(", ") || "AOE guided off-road trip"}\\nMailing address:',
    'Requested experiences: ${selectedExperiences.join(", ") || "AOE guided off-road trip"}\\nPhotography / elopement: ${photographyAddOns.find(p => p.id === selectedPhotographyId)?.name || "Not selected"} (quote pending)\\nMailing address:','submit custom quote photo');
  patched['src/pages/PlanYourTrip.jsx']=s;

  // Optional, single-file overrides for the two-stage summer/winter dropdowns.
  s=source['src/data/summerExplorer.js'];
  s=exactlyOnce(s,'export function getSummerExplorerPath(item) {',
    'export function getSummerExplorerPath(item) {\n  if (Array.isArray(item?.summerPath) && item.summerPath.length === 2) return item.summerPath;',
    'summer category override');
  patched['src/data/summerExplorer.js']=s;
  s=source['src/data/winterExplorer.js'];
  s=exactlyOnce(s,'export function getWinterExplorerPath(item) {',
    'export function getWinterExplorerPath(item) {\n  if (Array.isArray(item?.winterPath) && item.winterPath.length === 2) return item.winterPath;',
    'winter category override');
  patched['src/data/winterExplorer.js']=s;

  s=source['api/create-checkout-session.js'];
  // Extra defense: 'active:false' must block price and inventory at checkout,
  // for standalone AND multi-day requests. Do not edit existing formulas.
  const exGuard='    if (!ex) return res.status(400).json({error:`Unknown experience: ${id}`});';
  s=exactlyOnce(s,exGuard,exGuard+'\n    if (ex.active === false || ex.tripBuilder === false || ex.bookingMode === "quoteOnly") return res.status(400).json({error:`${ex.name} is not currently available for online checkout. Please request a quote.`});','server active and quote-only check');
  patched['api/create-checkout-session.js']=s;

  // Once migrated, the old Donna file becomes a compatibility adapter (no extra data source).
  patched['src/data/elopementPackages.js']=
    `// Compatibility adapter. Edit Donna's offerings ONLY in addOnCatalog.js.\n`+
    `import { photographyAddOns } from "./addOnCatalog.js";\n`+
    `export const elopementPackages = photographyAddOns.map(p => ({\n`+
    `  id:p.id, name:p.name, tagline:p.tagline, photographyProposal:p.photographyProposal,\n`+
    `  summary:p.description, includesAOE:p.includesAOE || [], status:p.status, image:p.image\n`+
    `}));\n`;
  return patched;
}

(async()=>{
  if (mode !== '--check' && mode !== '--apply') throw new Error('Use --check first, then --apply.');
  if(path.resolve(cwd)!==root) throw new Error(`Open the VS Code terminal in the website project root:\n${root}`);
  const required=['src/data/experiences.js','src/data/elopementPackages.js','src/pages/PlanYourTrip.jsx',
    'src/HomepageExperienceCatalog.jsx','src/components/ElopementPackages.jsx',
    'src/data/summerExplorer.js','src/data/winterExplorer.js','api/create-checkout-session.js'];
  const source=Object.fromEntries(required.map(p=>[p,read(p)]));
  if(fs.existsSync(path.join(root,'src/data/addOnCatalog.js'))) throw new Error('The master catalog already exists. Do not regenerate it: your manual changes would be at risk.');
  const patches=makePatches(source); // Preflight ALL locations, before modifying anything.
  const catalog=await createCatalog(source['src/data/experiences.js']);
  console.log(`\nPREVIEW: ${catalog.partnerCount} existing partner records + ${catalog.photoCount} Donna photography packages`);
  console.log('Files to change:');
  Object.keys(patches).forEach(p=>console.log('  '+p));
  console.log('New editable master file: src/data/addOnCatalog.js');
  if(mode==='--check'){ console.log('\nCHECK PASSED — no files changed.'); return; }
  const timestamp=new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir=path.join(root,'backup-master-addons-'+timestamp);
  fs.mkdirSync(backupDir,{recursive:true});
  required.forEach(p=>{const dst=path.join(backupDir,p);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(root,p),dst);});
  try {
    // Write generated catalog first; imports will resolve after the code updates.
    fs.writeFileSync(path.join(root,'src/data/addOnCatalog.js'),catalog.src,'utf8');
    for(const [p,data] of Object.entries(patches)) fs.writeFileSync(path.join(root,p),data,'utf8');
    console.log(`\nAPPLIED. Original files saved in ${path.relative(root,backupDir)}`);
    console.log('You can now manage all partner & photography entries in src/data/addOnCatalog.js');
  } catch(e) {
    for(const p of required) fs.copyFileSync(path.join(backupDir,p),path.join(root,p));
    try{ fs.unlinkSync(path.join(root,'src/data/addOnCatalog.js')); }catch{}
    throw new Error('Installation write error. Original files restored. '+e.message);
  }
})().catch(e=>fail(e.message));
