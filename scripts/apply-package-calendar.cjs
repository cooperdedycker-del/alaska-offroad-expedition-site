/* One-time, guarded update of BookPackage.jsx. The existing package checkout,
   prices, Stripe payload, and participant fields remain unchanged. */
const fs = require('node:fs');
const path = require('node:path');
const target = path.resolve(process.cwd(), 'src', 'BookPackage.jsx');
if (!fs.existsSync(target)) {
  console.error('Could not find src/BookPackage.jsx. Run this in your website root (where package.json lives).');
  process.exit(1);
}
const existing = fs.readFileSync(target, 'utf8');
let result = existing;
const originalImport = 'import DatePicker from "react-datepicker";';
const nextImport = 'import YearFirstPackageDatePicker from "./components/YearFirstPackageDatePicker";';
if (result.includes(nextImport) && result.includes('<YearFirstPackageDatePicker')) {
  console.log('Package calendar is already updated. No changes needed.');
  process.exit(0);
}
if (!result.includes(originalImport) || !result.includes('<DatePicker')) {
  console.error('BookPackage.jsx has changed. No modification made; please review the file first.');
  process.exit(1);
}
result = result.replace(originalImport, nextImport);
result = result.replace('<DatePicker', '<YearFirstPackageDatePicker');
fs.writeFileSync(target, result, 'utf8');
console.log('Updated src/BookPackage.jsx. Your original remains available through Git history.');
