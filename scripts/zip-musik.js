// Bungkus semua lagu di folder `music` menjadi beberapa ZIP kecil untuk dikirim lewat /unggah.
// Jalankan: node scripts/zip-musik.js        (default maksimal 90 MB per ZIP)
//      atau: node scripts/zip-musik.js 45     (maksimal 45 MB per ZIP)
// Hasilnya ada di folder `music-zip` (tidak ikut ke GitHub).
const fs = require("fs");
const path = require("path");
const AdmZip = require("adm-zip");
const config = require("../config");

const MB = 1024 * 1024;
const limit = (Number(process.argv[2]) || 90) * MB;
const root = path.join(__dirname, "..");
const src = path.join(root, config.music.folder);
const out = path.join(root, "music-zip");

const files = fs
  .readdirSync(src)
  .filter((f) => config.music.extensions.includes(path.extname(f).toLowerCase()))
  .map((f) => ({ name: f, size: fs.statSync(path.join(src, f)).size }))
  .sort((a, b) => a.name.localeCompare(b.name));

// Kelompokkan lagu supaya total tiap ZIP tidak melebihi batas
const groups = [];
let current = [];
let total = 0;
for (const file of files) {
  if (file.size > limit) {
    console.log(`⚠️ Dilewati (lebih besar dari batas): ${file.name}`);
    continue;
  }
  if (total + file.size > limit && current.length) {
    groups.push(current);
    current = [];
    total = 0;
  }
  current.push(file);
  total += file.size;
}
if (current.length) groups.push(current);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

groups.forEach((group, i) => {
  const zip = new AdmZip();
  for (const file of group) zip.addLocalFile(path.join(src, file.name));
  const target = path.join(out, `lagu-${i + 1}.zip`);
  zip.writeZip(target);
  const size = (fs.statSync(target).size / MB).toFixed(1);
  console.log(`✅ lagu-${i + 1}.zip  ${group.length} lagu  ${size} MB`);
});
console.log(`\nSelesai: ${files.length} lagu jadi ${groups.length} ZIP di folder music-zip.`);
