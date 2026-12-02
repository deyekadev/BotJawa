// Kecilkan ukuran semua lagu di folder `music` (ubah ke MP3 128 kbps), lalu buat ZIP-nya.
// Jalankan: node scripts/kecilkan-musik.js
// Hasil: lagu kecil di folder `music-kecil`, ZIP di folder `music-zip`. Folder `music` asli tidak diubah.
// Lagu yang bitrate-nya sudah rendah (<= 160 kbps) hanya disalin, namanya tetap.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const ffmpeg = require("ffmpeg-static");
const config = require("../config");
const { zipFolder } = require("./zip-musik");

const BITRATE = 128; // kbps
const MB = 1024 * 1024;
const root = path.join(__dirname, "..");
const src = path.join(root, config.music.folder);
const out = path.join(root, "music-kecil");

// Baca bitrate lagu dari keluaran ffmpeg (kbps), atau null kalau tidak terbaca.
function bitrateOf(file) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-i", file], { encoding: "utf8" });
  const match = /bitrate: (\d+) kb\/s/.exec(result.stderr || "");
  return match ? Number(match[1]) : null;
}

const files = fs.readdirSync(src).filter((f) => config.music.extensions.includes(path.extname(f).toLowerCase()));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let before = 0;
let after = 0;
files.forEach((name, i) => {
  const input = path.join(src, name);
  const size = fs.statSync(input).size;
  const rate = bitrateOf(input);
  const tag = `[${i + 1}/${files.length}]`;
  let target;

  if (rate && rate <= BITRATE + 32) {
    target = path.join(out, name);
    fs.copyFileSync(input, target);
    console.log(`${tag} disalin (${rate} kbps): ${name}`);
  } else {
    target = path.join(out, path.parse(name).name + ".mp3");
    const result = spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", input, "-vn", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", `${BITRATE}k`, target]);
    if (result.status !== 0) {
      console.log(`${tag} ⚠️ gagal, pakai file asli: ${name}`);
      fs.rmSync(target, { force: true });
      target = path.join(out, name);
      fs.copyFileSync(input, target);
    } else {
      console.log(`${tag} dikecilkan (${rate || "?"} → ${BITRATE} kbps): ${name}`);
    }
  }
  before += size;
  after += fs.statSync(target).size;
});

console.log(`\nUkuran total: ${(before / MB).toFixed(0)} MB → ${(after / MB).toFixed(0)} MB\n`);
zipFolder(out, path.join(root, "music-zip"));
