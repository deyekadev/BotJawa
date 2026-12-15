// Info lagu dari file audionya: judul, artis, durasi, dan cover (gambar yang tertanam di MP3/M4A/FLAC).
// Dibaca sekali per lagu lalu disimpan di memori; cover disimpan di folder data/covers.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const ffmpeg = require("ffmpeg-static");
const { trackPath, idOf } = require("./music-library");
const { dataFile } = require("./data-dir");

const cache = new Map(); // nama file -> { title, artist, duration, cover }
const loading = new Map(); // nama file -> Promise

const coverDir = () => {
  const dir = path.join(path.dirname(dataFile("x")), "covers");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(ffmpeg, args, { windowsHide: true });
    let err = "";
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => resolve({ code, err }));
    child.on("error", () => resolve({ code: 1, err }));
  });
}

// Baca info lagu (sekali saja). Return { title, artist, duration, cover } (bisa null semua).
async function loadMeta(name) {
  if (cache.has(name)) return cache.get(name);
  if (loading.has(name)) return loading.get(name);

  const job = (async () => {
    const meta = { title: null, artist: null, duration: null, cover: null };
    const file = trackPath(name);
    if (!file) return meta;

    const { err } = await run(["-hide_banner", "-i", file]);
    const tag = (key) => new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, "im").exec(err)?.[1]?.trim() || null;
    meta.title = tag("title");
    meta.artist = tag("artist") || tag("album_artist");
    const d = /Duration:\s*(\d+):(\d+):(\d+)/.exec(err);
    if (d) meta.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);

    // Cover = aliran gambar di dalam file audio (mjpeg / png)
    const pic = /Video:\s*(mjpeg|png)/i.exec(err);
    if (pic) {
      const out = path.join(coverDir(), `${idOf(name)}.${pic[1].toLowerCase() === "png" ? "png" : "jpg"}`);
      if (!fs.existsSync(out)) await run(["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-an", "-c:v", "copy", "-frames:v", "1", out]);
      if (fs.existsSync(out) && fs.statSync(out).size > 0) meta.cover = out;
    }
    cache.set(name, meta);
    return meta;
  })().finally(() => loading.delete(name));

  loading.set(name, job);
  return job;
}

// Info yang sudah ada di memori (tanpa menunggu), atau null kalau belum dibaca.
function peekMeta(name) {
  return cache.get(name) || null;
}

// "316" -> "05:16", "3725" -> "1:02:05"
function formatDuration(sec) {
  if (!sec) return null; // tidak diketahui / 0 detik: tidak ditampilkan
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${String(m).padStart(2, "0")}:${s}`;
}

module.exports = { loadMeta, peekMeta, formatDuration };
