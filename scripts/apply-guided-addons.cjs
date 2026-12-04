#!/usr/bin/env node
/** One-time, guarded modification of local Trip Builder; no Git or deployment actions. */
const fs = require('fs');
const path = require('path');
const file = path.resolve('src/pages/PlanYourTrip.jsx');
const component = path.resolve('src/components/GuidedAddOnFlow.jsx');
if (!fs.existsSync(file) || !fs.existsSync(component)) {
  console.error('STOP: Run from website root after copying the src/components folder.');
  process.exit(1);
}
const original = fs.readFileSync(file, 'utf8');
if (original.includes('import GuidedAddOnFlow from')) {
  console.log('ALREADY APPLIED — no changes made.');
  process.exit(0);
}
const startMark = '              <><div className="mb-5">';
const endMark = '              {/* NO EXPERIENCES AVAILABLE */}';
const start = original.indexOf(startMark);
const end = original.indexOf(endMark, start + startMark.length);
if (start === -1 || end === -1 || end - start > 10000 ||
    !original.slice(start, end).includes('SummerAddOnExplorer') ||
    !original.slice(start, end).includes('WinterAddOnExplorer') ||
    !original.slice(start, end).includes('Photography, Proposals')) {
  console.error('STOP: Trip Builder section differs from the version checked. No changes made.');
  process.exit(1);
}
const importMark = 'import WinterAddOnExplorer from "../components/WinterAddOnExplorer";';
if (!original.includes(importMark) || !original.includes('const partnerAddOns =') ||
    !original.includes('function toggleExperience(') || !original.includes('function handleContinue(')) {
  console.error('STOP: Required Trip Builder integration points not found. No changes made.');
  process.exit(1);
}
const oldSection = original.slice(start, end).trimEnd();
const replacement = `              {dayTripOnly ? (\n${oldSection}\n              ) : (\n                <GuidedAddOnFlow\n                  season={tripSeason}\n                  items={partnerAddOns}\n                  selectedIds={selectedPartnerExperiences.map(item => item.id)}\n                  maxAddOns={Math.max(0, availableAdventureDays - (tripSeason === "winter" && hasKnik ? 1 : 0))}\n                  onToggle={toggleExperience}\n                  onViewDetails={setDetailExperience}\n                  getPriceLabel={(experience) => {\n                    const quote = partnerQuote(experience, guestCount, experienceParticipants[experience.id], false);\n                    if (quote) return \`Estimated $\${quote.price.toLocaleString()} for your group\`;\n                    const info = getPartnerPriceInfo(experience);\n                    if (info) return \`From $\${info.customerPrice.toLocaleString()} · estimated\`;\n                    return "Custom quote — price confirmed by your guide";\n                  }}\n                  photographyItems={photographyForTrip}\n                  selectedPhotographyId={selectedPhotographyId}\n                  onPhotographyToggle={(id) => setSelectedPhotographyId(current => current === id ? "" : id)}\n                  onSkip={() => {\n                    setSelectedExperiences(current => current.filter(id => !experiences.some(ex => ex.id === id && ex.operator !== "AOE")));\n                    setSelectedPhotographyId("");\n                    handleContinue();\n                  }}\n                  onFinish={handleContinue}\n                />\n              )}\n`;
const source = original.replace(importMark, importMark + '\nimport GuidedAddOnFlow from "../components/GuidedAddOnFlow";');
const a = source.indexOf(startMark), b = source.indexOf(endMark, a+startMark.length);
const modified = source.slice(0, a) + replacement + source.slice(b);
if (process.argv.includes('--check')) {
  console.log('CHECK PASSED — compatible section identified. No files changed.');
  console.log('Would modify only: src/pages/PlanYourTrip.jsx');
  process.exit(0);
}
if (!process.argv.includes('--apply')) {
  console.log('Usage: node scripts/apply-guided-addons.cjs --check OR --apply');
  process.exit(1);
}
const backup = path.resolve('..', `PlanYourTrip-before-guided-addons-${new Date().toISOString().replace(/[:.]/g, '-')}.jsx.bak`);
fs.copyFileSync(file, backup);
fs.writeFileSync(file, modified);
console.log('APPLIED — Guided Add-On flow added for multi-day trips.');
console.log('Backup outside project: ' + backup);
console.log('Unchanged: day-trip booking choices, expedition pricing, Stripe, calendar, master catalog.');
console.log('Next: npm run build');
