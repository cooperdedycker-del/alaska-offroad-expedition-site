/**
 * Alaska Offroad Expedition — Reset Trip Builder control.
 * Only changes src/pages/PlanYourTrip.jsx, not pricing or checkout files.
 * Run from project root: node scripts/add-reset-trip-builder.cjs --check|--apply
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const mode = process.argv[2];
if (!['--check', '--apply'].includes(mode)) {
  console.error('Usage: node scripts/add-reset-trip-builder.cjs --check');
  console.error('       node scripts/add-reset-trip-builder.cjs --apply');
  process.exit(1);
}
const target = path.join(process.cwd(), 'src', 'pages', 'PlanYourTrip.jsx');
if (!fs.existsSync(target)) {
  console.error('STOP — src/pages/PlanYourTrip.jsx not found. Run from your website project root.');
  process.exit(1);
}
const original = fs.readFileSync(target, 'utf8');
const MARK = '// AOE_RESET_TRIP_BUILDER_V1';
if (original.includes(MARK)) {
  console.log(mode === '--check' ? 'CHECK PASSED — Reset Trip is already installed; no changes needed.' : 'Already installed — no files changed.');
  process.exit(0);
}

let next = original;
const errors = [];
function change(label, previous, replacement, expected = 1) {
  const found = next.split(previous).length - 1;
  if (found !== expected) {
    errors.push(`${label}: expected ${expected} match(es), found ${found}`);
    return;
  }
  next = next.split(previous).join(replacement);
}

// Shared appearance, deliberately distinct from Back.
change('Reset button style',
  '// Short display labels are presentation-only; booking IDs remain unchanged.',
  `const resetTripButtonStyle = "rounded-xl border border-red-400/40 bg-red-500/5 px-4 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/15";\n\n// Short display labels are presentation-only; booking IDs remain unchanged.`);

// All unsaved form state is cleared by navigating to a clean instance of the
// Trip Builder. Remove its 24-hour session draft BEFORE the navigation.
// Approve the deliberate navigation so the existing unsaved-work guard does
// not show a redundant second warning. Browser confirmation happens first.
change('Reset behavior',
  '  function handleBack() {',
  `  ${MARK}\n  function handleResetTrip() {\n    if (!window.confirm("Reset your trip and clear all selections? This cannot be undone.")) return;\n    navigationApprovedRef.current = true;\n    try { window.sessionStorage.removeItem(DRAFT_KEY); } catch { /* Storage may be blocked. */ }\n    window.location.replace("/plan-your-trip");\n  }\n\n  function handleBack() {`);

// Step 3 footer: keep Continue and add Reset next to Back.
change('Step 3 footer',
  '            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">\n              <button type="button" onClick={handleBack} className={secondaryButton}>← Back</button>',
  '            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">\n              <div className="flex flex-wrap items-center gap-2">\n                <button type="button" onClick={handleBack} className={secondaryButton}>← Back</button>\n                <button type="button" onClick={handleResetTrip} className={resetTripButtonStyle}>↻ Reset Trip</button>\n              </div>');

// Steps 1 and 2 share a footer. Keep Reset directly next to Back.
// Step 1 has no previous step, so Back is shown disabled.
change('Steps 1–2 left footer layout',
  '            <div>\n\n              {step === 2 && (',
  '            <div className="flex flex-wrap items-center gap-2">\n\n              {step === 2 && (');
change('Step 1 Back button',
  '              {step === 1 && (\n                <div className="text-sm text-neutral-400">\n                  Step 1 of 5\n                </div>\n              )}',
  '              {step === 1 && (\n                <button type="button" disabled className={`${secondaryButton} disabled:cursor-not-allowed disabled:opacity-40`}>← Back</button>\n              )}');
change('Reset beside Back on Steps 1–2',
  '              {step === 2 && (\n                <div className="mt-2 text-sm text-orange-300">',
  '              <button type="button" onClick={handleResetTrip} className={resetTripButtonStyle}>↻ Reset Trip</button>\n\n              {step === 2 && (\n                <div className="mt-2 text-sm text-orange-300">');

// Allow the first two footer buttons and primary Continue to wrap on a phone.
change('Steps 1–2 mobile footer',
  '          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">\n\n            <div className="flex flex-wrap items-center gap-2">',
  '          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">\n\n            <div className="flex flex-wrap items-center gap-2">');

// Step 4/5 footer. Only the two onBack footers are touched, never other buttons.
change('Steps 4–5 footers',
  '        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">\n          <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>',
  '        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">\n          <div className="flex flex-wrap items-center gap-2">\n            <button type="button" onClick={onBack} className={secondaryButton}>← Back</button>\n            <button type="button" onClick={onReset} className={resetTripButtonStyle}>↻ Reset Trip</button>\n          </div>', 2);

// Pass handler into steps 4 and 5.
change('Step 4 reset prop',
  'onBack={handleBack} onContinue={handleContinue}',
  'onBack={handleBack} onReset={handleResetTrip} onContinue={handleContinue}');
change('Step 5 reset prop',
  'onBack={handleBack}\n    selectedExperiences={selectedExperiences}',
  'onBack={handleBack} onReset={handleResetTrip}\n    selectedExperiences={selectedExperiences}');
change('Step 4 component signature',
  'driverCount, trailLevel, onBack, onContinue}) {',
  'driverCount, trailLevel, onBack, onReset, onContinue}) {');
change('Step 5 component signature',
  'hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly, selectedPhotographyId}) {',
  'hasUnpricedExperiences, hasSchedulingConflict, needsCustomQuote, dayTripOnly, selectedPhotographyId, onReset}) {');

if (errors.length) {
  console.error('STOP — compatibility check failed; NO files changed.');
  errors.forEach(err => console.error(` • ${err}`));
  console.error('Your local file differs from the last checked layout. Do not force the update.');
  process.exit(1);
}

if (mode === '--check') {
  console.log('CHECK PASSED — all Reset Trip insertion points match. No files changed.');
  console.log('Only src/pages/PlanYourTrip.jsx will be modified; existing pricing and checkout stay untouched.');
  process.exit(0);
}
const backups = path.join(os.homedir(), 'AOE-Trip-Builder-Backups');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backup = path.join(backups, `PlanYourTrip-before-reset-${timestamp}.jsx`);
try {
  fs.mkdirSync(backups, { recursive: true });
  fs.copyFileSync(target, backup, fs.constants.COPYFILE_EXCL);
  // Fail rather than write if source changed between initial read and backup.
  const copied = fs.readFileSync(backup, 'utf8');
  if (crypto.createHash('sha256').update(copied).digest('hex') !== crypto.createHash('sha256').update(original).digest('hex')) {
    throw new Error('Source changed during backup; no website files changed.');
  }
  fs.writeFileSync(target, next, 'utf8');
  console.log('APPLIED — Reset Trip is now beside Back in steps 1–5.');
  console.log('Backup saved outside the project:', backup);
  console.log('Nothing was pushed or deployed. Run: npm run build');
} catch (error) {
  console.error('STOP — no changes applied successfully:', error.message);
  process.exit(1);
}
