/**
 * One-time update: match Donna's THREE package photos to the master catalog.
 * Only replaces the `image` value of the three known photography records.
 * Does not touch pricing, checkout, reservations, other listings, or GitHub.
 *
 * node scripts/update-elopement-catalog-images.cjs --check
 * node scripts/update-elopement-catalog-images.cjs --apply
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const relativeCatalog = "src/data/addOnCatalog.js";
const catalogPath = path.join(root, relativeCatalog);
const changes = {
  "donna-knik-intimate": "/images/elopements/intimate-elopement.webp",
  "donna-knik-adventure": "/images/elopements/glacier-adventure.webp",
  "donna-knik-ultimate": "/images/elopements/ultimate-alaska.webp",
};

function die(message) {
  console.error(`\nSTOPPED: ${message}`);
  process.exitCode = 1;
}

function readMasterArray(source) {
  const label = "export const MASTER_ADD_ONS = ";
  const start = source.indexOf(label);
  if (start === -1 || source.indexOf(label, start + label.length) !== -1) {
    throw new Error("Expected exactly one MASTER_ADD_ONS export. No files changed.");
  }
  const arrayStart = start + label.length;
  let insideString = false;
  let escaped = false;
  let depth = 0;
  let arrayEnd = -1;
  for (let i = arrayStart; i < source.length; i++) {
    const c = source[i];
    if (insideString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') insideString = false;
    } else if (c === '"') insideString = true;
    else if (c === '[') depth++;
    else if (c === ']') {
      depth--;
      if (depth === 0) { arrayEnd = i + 1; break; }
    }
  }
  if (arrayEnd < 0) throw new Error("Could not locate the end of MASTER_ADD_ONS. No files changed.");
  const entries = JSON.parse(source.slice(arrayStart, arrayEnd));
  if (!Array.isArray(entries)) throw new Error("MASTER_ADD_ONS is not an array.");
  return { entries, arrayStart, arrayEnd };
}

function main() {
  const mode = process.argv[2];
  if (!["--check", "--apply"].includes(mode)) {
    throw new Error("Use --check first; then use --apply after CHECK PASSED.");
  }
  if (process.cwd() !== root) {
    throw new Error(`Run this command from your website root: ${root}`);
  }
  if (!fs.existsSync(catalogPath)) {
    throw new Error("Master catalog not found at src/data/addOnCatalog.js. No files changed.");
  }
  const componentPath = path.join(root,"src/components/ElopementPackages.jsx");
  if (!fs.existsSync(componentPath) ||
      !fs.readFileSync(componentPath,"utf8").includes("hero-say-i-do.webp")) {
    throw new Error("The new ElopementPackages.jsx has not been copied into src/components yet.");
  }
  for (const asset of ["/images/elopements/hero-say-i-do.webp", ...Object.values(changes)]) {
    const localPath = path.join(root,"public",asset.slice(1));
    if (!fs.existsSync(localPath) || fs.statSync(localPath).size < 20000) {
      throw new Error(`Missing image: ${localPath}. Copy all four WebP files first.`);
    }
  }
  const original = fs.readFileSync(catalogPath, "utf8");
  const {entries,arrayStart,arrayEnd} = readMasterArray(original);
  for (const [id, image] of Object.entries(changes)) {
    const matches = entries.filter(x => x.id === id);
    if (matches.length !== 1 || matches[0].kind !== "photography") {
      throw new Error(`Expected exactly one photography listing with ID ${id}; found ${matches.length}. No files changed.`);
    }
    console.log(`${matches[0].name}: ${matches[0].image || "(none)"} -> ${image}`);
    matches[0].image = image;
  }
  const updated = original.slice(0,arrayStart) + JSON.stringify(entries,null,2) + original.slice(arrayEnd);
  const reread = readMasterArray(updated).entries;
  if (reread.length !== entries.length) throw new Error("Entry count changed unexpectedly.");
  if (mode === "--check") {
    console.log("\nCHECK PASSED - all 4 image files found; master catalog can be updated. No files changed.");
    return;
  }
  if (updated === original) {
    console.log("\nALREADY UPDATED - catalog images already match. No change needed.");
    return;
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(root, `backup-elopement-photos-${stamp}`);
  fs.mkdirSync(backupDir,{recursive:true});
  fs.copyFileSync(catalogPath,path.join(backupDir,"addOnCatalog.js"));
  fs.writeFileSync(catalogPath,updated,"utf8");
  console.log(`\nAPPLIED - 3 photography images updated in ${relativeCatalog}`);
  console.log(`Backup saved: ${path.relative(root,backupDir)}/addOnCatalog.js`);
  console.log("No other excursions, prices, checkout settings, or booking rules changed.");
}
try { main(); } catch(error) { die(error.message); }
