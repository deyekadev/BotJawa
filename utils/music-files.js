const fs = require("fs");
const path = require("path");
const config = require("../config");
const { musicDir, trackPath } = require("./music-library");

const MAX_BYTES = 50 * 1024 * 1024; // batas aman per file

// Bersihkan nama file dari karakter yang tidak boleh dipakai di nama file.
function safeName(name) {
  return path.basename(String(name)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
}

// Unduh lampiran Discord ke folder lagu. Return { ok, message }.
async function saveAttachment(attachment, { overwrite = false } = {}) {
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
