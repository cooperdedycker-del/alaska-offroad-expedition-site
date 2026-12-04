#!/usr/bin/env node
/** Local-only guarded adapter. Never runs git or deploys. Does not modify prices or server APIs. */
const fs = require("fs");
const path = require("path");
const homepagePath = path.resolve("src/HomepageExperienceCatalog.jsx");
const tripPath = path.resolve("src/pages/PlanYourTrip.jsx");
const required = [
  homepagePath, tripPath,
  path.resolve("src/components/GuidedAddOnFlow.jsx"),
  path.resolve("src/components/SimpleCategoryExplorer.jsx"),
  path.resolve("src/components/ExcursionListingCard.jsx"),
];
const checkOnly = process.argv.includes("--check");
const apply = process.argv.includes("--apply");
if (!checkOnly && !apply) { console.error("Usage: node scripts/apply-clean-excursions.cjs --check OR --apply"); process.exit(1); }
for (const file of required) {
  if (!fs.existsSync(file)) { console.error(`STOP: Missing ${path.relative(process.cwd(), file)}. No changes made.`); process.exit(1); }
}
function assert(ok, message) { if (!ok) throw new Error(`STOP: ${message}. No changes made.`); }
function once(source, needle, replacement, description) {
  assert(source.includes(needle), `Couldn't find ${description}`);
  assert(source.indexOf(needle) === source.lastIndexOf(needle), `Found multiple ${description} locations`);
  return source.replace(needle, replacement);
}
function addImport(source, mark, importLine) {
  if (source.includes(importLine)) return source;
  return once(source, mark, `${mark}\n${importLine}`, `import anchor ${mark}`);
}
function patchHomepage(original) {
  let out = original;
  // Replace only the card presentation; keep existing catalog filtering and pricing.
  const from = "function ExperienceCard({ item, onViewDetails }) {";
  const end = "export default function HomepageExperienceCatalog() {";
  if (!out.includes('import ExcursionListingCard from "./components/ExcursionListingCard";')) {
    const i = out.indexOf(from), j = out.indexOf(end, i + from.length);
    assert(i !== -1 && j > i && j - i < 6000, "Homepage excursion-card layout differs from verified version");
    const block = `function ExperienceCard({ item, onViewDetails }) {
  const info = getPartnerPriceInfo(item);
  const unit = info?.unitLabel ?? {perPerson:"person", perVehicle:"vehicle", perCharter:"charter", perNight:"night"}[info?.unit];
  return (
    <ExcursionListingCard
      item={item}
      priceLabel={info ? \`From $\${info.customerPrice.toLocaleString("en-US")}/\${unit} · estimated\` : "Price available on request"}
      onViewDetails={() => onViewDetails(item)}
      selectHref={\`/plan-your-trip?experience=\${encodeURIComponent(item.id)}\`}
      selectLabel="Plan this experience"
    />
  );
}

`;
    out = out.slice(0, i) + block + out.slice(j);
    out = addImport(out, 'import ExperienceDetailsModal from "./components/ExperienceDetailsModal";', 'import ExcursionListingCard from "./components/ExcursionListingCard";');
  }
  // Collapse duplicate homepage photography gallery; existing /elopements link remains.
  const photoSection = `        {photographyAddOns.length > 0 && (\n          <section`;
  const outerList = `        <div className="space-y-8">`;
  if (out.includes(photoSection)) {
    const start = out.indexOf(photoSection);
    const finish = out.indexOf(outerList, start);
    assert(finish > start && finish - start < 7000, "Homepage photography section doesn't match verified structure");
    out = out.slice(0, start) + out.slice(finish);
  }
  // Replace the crowded, nested homepage explorers with two clean season choices.
  // Each reveals ONE category dropdown and then the same card used in Trip Builder.
  if (!out.includes('data-aoe-simple-catalog')) {
    const startMark = '        <div className="space-y-8">';
    const endMark = '      </div>\n      <ExperienceDetailsModal';
    const a = out.indexOf(startMark), b = out.indexOf(endMark, a + startMark.length);
    assert(a !== -1 && b > a && b - a < 15000 &&
      out.slice(a,b).includes('WinterAddOnExplorer') && out.slice(a,b).includes('SummerAddOnExplorer'),
      "Homepage season explorer layout differs from verified version");
    const replacement = `        <div className="space-y-4" data-aoe-simple-catalog="true">
          {winterItems.length > 0 && (
            <details className="group rounded-2xl border border-white/20 bg-neutral-900/70">
              <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-lg font-extrabold text-white sm:p-5">
                <span>Winter Adventures</span>
                <span className="text-sm text-orange-300 group-open:hidden">Browse ↓</span>
                <span className="hidden text-sm text-orange-300 group-open:inline">Close ↑</span>
              </summary>
              <div className="border-t border-white/10 p-3 sm:p-5">
                <SimpleCategoryExplorer season="winter" items={winterItems} renderCard={item => <ExperienceCard key={item.id} item={item} onViewDetails={setDetailExperience} />} />
              </div>
            </details>
          )}
          {summerItems.length > 0 && (
            <details className="group rounded-2xl border border-white/20 bg-neutral-900/70">
              <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-lg font-extrabold text-white sm:p-5">
                <span>Summer &amp; Year-Round Adventures</span>
                <span className="text-sm text-orange-300 group-open:hidden">Browse ↓</span>
                <span className="hidden text-sm text-orange-300 group-open:inline">Close ↑</span>
              </summary>
              <div className="border-t border-white/10 p-3 sm:p-5">
                <SimpleCategoryExplorer season="summer" items={summerItems} renderCard={item => <ExperienceCard key={item.id} item={item} onViewDetails={setDetailExperience} />} />
              </div>
            </details>
          )}
        </div>
`;
    out = out.slice(0,a) + replacement + out.slice(b);
    const summerDefinition = '  const summerItems = visible.filter(item => item.season !== "winter" && !getAddOnCategoryIds(item, "summer").includes("snow"));';
    out = once(out, summerDefinition, summerDefinition + '\n  const winterItems = visible.filter(item => item.season !== "summer");', "homepage seasonal listing definition");
  }
  assert(out.includes('data-aoe-simple-catalog'), "Homepage simplified category layout not found");
  out = addImport(out, 'import ExperienceDetailsModal from "./components/ExperienceDetailsModal";', 'import SimpleCategoryExplorer from "./components/SimpleCategoryExplorer";');
  return out;
}
function patchTrip(original) {
  let out = original;
  // If the previous guided flow installer hasn't been run, connect it without
  // replacing the full Trip Builder / its state and checkout calculations.
  if (!out.includes('import GuidedAddOnFlow from "../components/GuidedAddOnFlow";')) {
    const startMark = '              <><div className="mb-5">';
    const endMark = '              {/* NO EXPERIENCES AVAILABLE */}';
    const a = out.indexOf(startMark), b = out.indexOf(endMark, a + startMark.length);
    assert(a !== -1 && b > a && b - a < 12000 && out.slice(a,b).includes('SummerAddOnExplorer') && out.slice(a,b).includes('Photography, Proposals'), "Multi-day add-on section differs from earlier build");
    const old = out.slice(a,b).trimEnd();
    const section = `              {dayTripOnly ? (\n${old}\n              ) : (\n                <GuidedAddOnFlow\n                  season={tripSeason}\n                  items={partnerAddOns}\n                  selectedIds={selectedPartnerExperiences.map(item => item.id)}\n                  maxAddOns={Math.max(0, availableAdventureDays - (tripSeason === "winter" && hasKnik ? 1 : 0))}\n                  onToggle={toggleExperience}\n                  onViewDetails={setDetailExperience}\n                  getPriceLabel={(experience) => {\n                    const quote = partnerQuote(experience, guestCount, experienceParticipants[experience.id], false);\n                    if (quote) return \`Estimated $\${quote.price.toLocaleString()} for your group\`;\n                    const info = getPartnerPriceInfo(experience);\n                    if (info) return \`From $\${info.customerPrice.toLocaleString()} · estimated\`;\n                    return "Custom quote — price confirmed by your guide";\n                  }}\n                  photographyItems={photographyForTrip}\n                  selectedPhotographyId={selectedPhotographyId}\n                  onPhotographyToggle={(id) => setSelectedPhotographyId(current => current === id ? "" : id)}\n                  onFinish={handleContinue}\n                />\n              )}\n`;
    out = out.slice(0,a) + section + out.slice(b);
    out = addImport(out, 'import WinterAddOnExplorer from "../components/WinterAddOnExplorer";', 'import GuidedAddOnFlow from "../components/GuidedAddOnFlow";');
  }
  // On standalone DAY TRIPS, retain one-activity booking, only simplify the
  // discovery UI and standardize its cards. No rate or validation changes.
  if (out.includes('<SummerAddOnExplorer items={partnerAddOns}')) {
    out = once(out, '<SummerAddOnExplorer items={partnerAddOns}', '<SimpleCategoryExplorer season="summer" items={partnerAddOns}', "Trip Builder summer dropdown");
  }
  if (out.includes('<WinterAddOnExplorer items={partnerAddOns}')) {
    out = once(out, '<WinterAddOnExplorer items={partnerAddOns}', '<SimpleCategoryExplorer season="winter" items={partnerAddOns}', "Trip Builder winter dropdown");
  }
  assert(out.includes('<SimpleCategoryExplorer season="summer" items={partnerAddOns}') && out.includes('<SimpleCategoryExplorer season="winter" items={partnerAddOns}'), "Trip Builder single-category dropdown not found");
  out = addImport(out, 'import WinterAddOnExplorer from "../components/WinterAddOnExplorer";', 'import SimpleCategoryExplorer from "../components/SimpleCategoryExplorer";');

  if (!out.includes('import ExcursionListingCard from "../components/ExcursionListingCard";')) {
    const a = out.indexOf('  const renderAddOnCard = (experience) => {');
    const b = out.indexOf('  const quoteSelectedNames =', a + 35);
    assert(a !== -1 && b > a && b - a < 12500 && out.slice(a,b).includes('toggleExperience(experience.id)') && out.slice(a,b).includes('priceLabel'), "Trip Builder excursion-card section differs from verified version");
    const replacement = `  const renderAddOnCard = (experience) => {\n    const selected = selectedExperiences.includes(experience.id);\n    const quote = experience.operator !== "AOE"\n      ? partnerQuote(experience, guestCount, experienceParticipants[experience.id], dayTripOnly) : null;\n    const priceInfo = getPartnerPriceInfo(experience);\n    let priceLabel = "Price available on request";\n    if (dayTripOnly && quote) {\n      priceLabel = \`$\${quote.price.toLocaleString()} for your selected group · \${quote.label}\`;\n    } else if (priceInfo) {\n      const unit = priceInfo.unitLabel ? \`/\${priceInfo.unitLabel}\` : {perPerson:"/person",perVehicle:"/vehicle",perCharter:"/charter",perNight:"/night"}[priceInfo.unit] || "";\n      priceLabel = \`From $\${priceInfo.customerPrice.toLocaleString("en-US")}\${unit} · estimated\`;\n    }\n    const full = !dayTripOnly && !selected && usedAdventureDays >= availableAdventureDays;\n    return (\n      <ExcursionListingCard\n        key={experience.id}\n        item={experience}\n        priceLabel={priceLabel}\n        selected={selected}\n        disabled={full}\n        onViewDetails={() => setDetailExperience(experience)}\n        onSelect={() => toggleExperience(experience.id)}\n        selectLabel={selected ? "✓ Selected — remove" : full ? "All adventure days scheduled" : dayTripOnly ? "Choose this tour" : quote ? "Add to my trip" : "Add — price pending"}\n      />\n    );\n  };\n\n`;
    out = out.slice(0,a) + replacement + out.slice(b);
    out = addImport(out, 'import ExperienceDetailsModal from "../components/ExperienceDetailsModal";', 'import ExcursionListingCard from "../components/ExcursionListingCard";');
  }
  return out;
}
try {
  const beforeHome = fs.readFileSync(homepagePath, "utf8");
  const beforeTrip = fs.readFileSync(tripPath, "utf8");
  const afterHome = patchHomepage(beforeHome);
  const afterTrip = patchTrip(beforeTrip);
  if (checkOnly) {
    console.log("CHECK PASSED — compatible local files found. No changes made.");
    console.log("Homepage will use the shared card and single category selector.");
    console.log("Trip Builder will use the guided multi-day flow and matching cards.");
    process.exit(0);
  }
  if (beforeHome === afterHome && beforeTrip === afterTrip) {
    console.log("ALREADY APPLIED — no changes needed.");
    process.exit(0);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backup = path.resolve("..", `AOE-excursions-backup-${stamp}`);
  fs.mkdirSync(backup, {recursive:true});
  fs.copyFileSync(homepagePath, path.join(backup, "HomepageExperienceCatalog.jsx"));
  fs.copyFileSync(tripPath, path.join(backup, "PlanYourTrip.jsx"));
  if (beforeHome !== afterHome) fs.writeFileSync(homepagePath, afterHome);
  if (beforeTrip !== afterTrip) fs.writeFileSync(tripPath, afterTrip);
  console.log("APPLIED — Homepage and Trip Builder display now use the same excursion-card component.");
  console.log("Backup outside Git repository: " + backup);
  console.log("Unchanged: booking prices, deposits, existing reservations, checkout, day-trip capacity and calendar.");
  console.log("Next: npm run build; then npm run dev to preview locally.");
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
