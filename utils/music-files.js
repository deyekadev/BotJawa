const fs = require("fs");
const AdmZip = require("adm-zip");
const path = require("path");
const config = require("../config");
const { musicDir, trackPath } = require("./music-library");

const MAX_BYTES = 50 * 1024 * 1024; // batas aman per file lagu
const MAX_ZIP_BYTES = 100 * 1024 * 1024; // batas ukuran ZIP yang diunduh
const MAX_UNZIPPED_BYTES = 1024 * 1024 * 1024; // batas total isi ZIP (pengaman)

// Bersihkan nama file dari karakter yang tidak boleh dipakai di nama file.
function safeName(name) {
  return path.basename(String(name)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
}

// Buka ZIP dan simpan semua file audio di dalamnya (tanpa subfolder). Return { ok, message }.
async function saveZip(attachment, { overwrite = false } = {}) {
  const name = safeName(attachment.name);
  if (attachment.size > MAX_ZIP_BYTES) {
    return { ok: false, message: `\`${name}\`: ZIP terlalu besar (maksimal 100 MB).` };
  }
  const response = await fetch(attachment.url);
  if (!response.ok) return { ok: false, message: `\`${name}\`: gagal diunduh (HTTP ${response.status}).` };

  const entries = new AdmZip(Buffer.from(await response.arrayBuffer())).getEntries().filter((e) => !e.isDirectory);
  const total = entries.reduce((sum, e) => sum + e.header.size, 0);
  if (total > MAX_UNZIPPED_BYTES) return { ok: false, message: `\`${name}\`: isi ZIP terlalu besar.` };

  const dir = musicDir();
  fs.mkdirSync(dir, { recursive: true });
  let saved = 0;
  let skipped = 0;
  let unsupported = 0;
  for (const entry of entries) {
    const fileName = safeName(entry.entryName);
    if (!fileName || fileName.startsWith(".")) continue; // abaikan file tersembunyi (mis. __MACOSX)
    if (!config.music.extensions.includes(path.extname(fileName).toLowerCase()) || entry.header.size > MAX_BYTES) {
      unsupported++;
      continue;
    }
    const target = path.join(dir, fileName);
    if (fs.existsSync(target) && !overwrite) {
      skipped++;
      continue;
    }
    fs.writeFileSync(target, entry.getData());
    saved++;
  }

  const notes = [];
  if (skipped) notes.push(`${skipped} dilewati karena sudah ada`);
  if (unsupported) notes.push(`${unsupported} dilewati (bukan audio / terlalu besar)`);
  return { ok: true, message: `\`${name}\`: ${saved} lagu tersimpan${notes.length ? ` (${notes.join(", ")})` : ""}.` };
}

// Unduh lampiran Discord ke folder lagu. Return { ok, message }.
async function saveAttachment(attachment, { overwrite = false } = {}) {
  if (path.extname(attachment.name || "").toLowerCase() === ".zip") return saveZip(attachment, { overwrite });
  const name = safeName(attachment.name);
  const ext = path.extname(name).toLowerCase();
  if (!config.music.extensions.includes(ext)) {
    return { ok: false, message: `\`${name}\`: format ${ext || "tanpa ekstensi"} tidak didukung.` };
  }
  if (attachment.size > MAX_BYTES) {
    return { ok: false, message: `\`${name}\`: terlalu besar (maksimal 50 MB).` };
  }

  const dir = musicDir();
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, name);
  if (fs.existsSync(target) && !overwrite) {
    return { ok: false, message: `\`${name}\`: sudah ada. Pakai opsi \`timpa\` kalau mau menggantinya.` };
  }

  const response = await fetch(attachment.url);
  if (!response.ok) return { ok: false, message: `\`${name}\`: gagal diunduh (HTTP ${response.status}).` };
  fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  return { ok: true, message: `\`${name}\`: tersimpan.` };
}

// Hapus satu lagu dari folder. Return true kalau berhasil.
function deleteTrack(name) {
  const file = trackPath(name);
  if (!file) return false;
  fs.unlinkSync(file);
  return true;
}

module.exports = { saveAttachment, deleteTrack };
