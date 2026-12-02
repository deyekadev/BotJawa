const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const config = require("../config");

const MAX_TRACKS = 25; // batas menu pilihan Discord

// Folder lagu. Di Railway isi variabel MUSIC_DIR dengan lokasi Volume (misalnya /data/music);
// kalau kosong dipakai folder `music` di dalam folder bot.
function musicDir() {
  return process.env.MUSIC_DIR || path.join(__dirname, "..", config.music.folder);
}

// Semua file audio, urut abjad.
function listAllTracks() {
  try {
    return fs
      .readdirSync(musicDir())
      .filter((f) => config.music.extensions.includes(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

// 25 lagu pertama, untuk menu pilihan di panel.
function listTracks() {
  return listAllTracks().slice(0, MAX_TRACKS);
}

// Samakan huruf untuk pencarian: tanpa aksen, tanpa beda huruf besar/kecil.
const norm = (text) => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Cari lagu: semua kata di pencarian harus ada di judul (tanpa membedakan huruf besar/kecil).
// Judul yang diawali kata pertama pencarian ditaruh paling atas.
function searchTracks(query, limit = MAX_TRACKS) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const all = listAllTracks();
  if (!words.length) return all.slice(0, limit);

  return all
    .map((f) => ({ f, title: norm(trackTitle(f)) }))
    .filter(({ title }) => words.every((w) => title.includes(w)))
    .sort((x, y) => Number(y.title.startsWith(words[0])) - Number(x.title.startsWith(words[0])))
    .slice(0, limit)
    .map(({ f }) => f);
}

// Kode pendek stabil untuk sebuah file. Nilai di menu/autocomplete Discord dibatasi 100 karakter,
// sedangkan nama file bisa lebih panjang, jadi yang dikirim adalah kode ini, bukan nama file.
function idOf(name) {
  return "t" + crypto.createHash("sha1").update(String(name)).digest("base64url").slice(0, 12);
}

// Ubah masukan menjadi nama file asli: kode, nama file persis, atau judul yang diketik (hasil pertama).
// Return null kalau tidak ada yang cocok.
function resolveTrack(value) {
  const all = listAllTracks();
  const v = String(value);
  const byId = all.find((f) => idOf(f) === v);
  if (byId) return byId;
  const exact = all.find((f) => f === v || norm(trackTitle(f)) === norm(v));
  if (exact) return exact;
  return searchTracks(v, 1)[0] || null;
}

// Path lengkap file, atau null kalau tidak ada. basename mencegah keluar dari folder musik.
function trackPath(name) {
  const full = path.join(musicDir(), path.basename(String(name)));
  return fs.existsSync(full) ? full : null;
}

function trackTitle(name) {
  return path.basename(name, path.extname(name));
}

module.exports = { musicDir, listAllTracks, listTracks, searchTracks, idOf, resolveTrack, trackPath, trackTitle, MAX_TRACKS };
