/**
 * Alaska Offroad Expedition — solo-driver wording only.
 * Applies to the previously installed simplified Step 1.
 * No pricing, booking, seat count, or other UI logic changes.
 * Usage: node scripts/fix-solo-driver-label.cjs --check | --apply
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const mode = process.argv[2];
if (mode !== '--check' && mode !== '--apply') {
  console.error('Usage: node scripts/fix-solo-driver-label.cjs --check | --apply');
  process.exit(1);
}
const file = path.resolve('src/pages/PlanYourTrip.jsx');
if (!fs.existsSync(file)) {
  console.error('STOP — src/pages/PlanYourTrip.jsx not found. Run from your website folder.');
  process.exit(1);
}
const original = fs.readFileSync(file, 'utf8');
const normalized = original.replace(/\r\n/g, '\n');
const oldButton = '                            1 Driver + Passengers\n';
const newButton = '                            {Number(guestCount) === 1 ? "1 Driver" : "1 Driver + Passengers"}\n';
const oldRecap = '                          {Number(driverCount) === 1 ? `1 driver · ${Math.max(0, Number(guestCount) - 1)} passenger(s)` : `${Number(guestCount)} passenger(s)`}\n';
const newRecap = '                          {Number(driverCount) === 1\n                            ? (Number(guestCount) === 1 ? "1 driver" : `1 driver · ${Number(guestCount) - 1} passenger(s)`)\n                            : `${Number(guestCount)} passenger(s)`}\n';
const count = (text, sub) => text.split(sub).length - 1;
if (normalized.includes(newButton) && normalized.includes(newRecap)) {
  console.log('ALREADY INSTALLED — no changes required.');
  process.exit(0);
}
if (count(normalized, oldButton) !== 1 || count(normalized, oldRecap) !== 1) {
  console.error('STOP — wording differs from the simplified Step 1. No files changed.');
  console.error(`Driver button match: ${count(normalized, oldButton)}; recap match: ${count(normalized, oldRecap)}.`);
  process.exit(1);
}
const updated = normalized.replace(oldButton, newButton).replace(oldRecap, newRecap);
if (mode === '--check') {
  console.log('CHECK PASSED — only the one-driver label and seat recap will change. No files changed.');
  process.exit(0);
}
const backupDir = path.join(os.homedir(), 'AOE-Trip-Builder-Backups', 'solo-driver-wording-'+new Date().toISOString().replace(/[:.]/g, '-'));
try {
  fs.mkdirSync(backupDir, {recursive:true});
  const backupFile = path.join(backupDir,'PlanYourTrip.jsx');
  fs.copyFileSync(file, backupFile, fs.constants.COPYFILE_EXCL);
  const hash = text => crypto.createHash('sha256').update(text).digest('hex');
  if (hash(fs.readFileSync(backupFile)) !== hash(original) || hash(fs.readFileSync(file)) !== hash(original)) throw new Error('File changed during backup; no changes applied.');
  fs.writeFileSync(file, original.includes('\r\n') ? updated.replace(/\n/g,'\r\n') : updated, 'utf8');
  console.log('APPLIED — 1 guest now shows "1 Driver"; 2+ guests show "1 Driver + Passengers".');
  console.log('Backup:',backupFile);
  console.log('No pricing or server files were changed. Run: npm run build');
} catch (error) {
  console.error('STOP:', error.message);
  process.exit(1);
}
