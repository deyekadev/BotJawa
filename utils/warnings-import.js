// Impor banyak peringatan sekaligus dari teks (satu baris = satu peringatan).
// Contoh baris: "BudiGamer spam", "- BudiGamer - toxic", "1. BudiGamer"
const { findRobloxUser } = require("./roblox-users");
const { addWarning } = require("./warnings-store");

// Baris kepala pesan hasil salin dari Discord, misalnya "Andika — 05/12/2026 20:01",
// "Andika — Today at 8:01 PM", "Andika — Kemarin pukul 20.01". Baris seperti ini dilewati.
const HEADER = /\s[—–-]\s*(?:\d{1,4}[/.-]\d|today|yesterday|hari ini|kemarin|\d{1,2}[:.]\d{2})/i;
const NOISE = /^(?:\(edited\)|\(diedit\)|\[?\d{1,2}[:.]\d{2}(?:\s?[AP]M)?\]?)$/i;

// Ubah satu baris menjadi { usn, reason }, atau null kalau bukan baris data.
function parseLine(line) {
  if (HEADER.test(line) || NOISE.test(line.trim())) return null;
  const clean = line
    .replace(/^\s*\[[^\]]{3,20}\]\s*[^:\s][^:]{0,31}:\s*/, "") // mode ringkas: "[20:01]Andika: isi"
    .replace(/\s*\((?:edited|diedit)\)\s*$/i, "")
    .replace(/^\s*(?:[-*•>]|\d+[.)])\s*/, "") // buang tanda daftar di depan
    .replace(/<@!?&?\d+>/g, "") // buang mention
    .trim();
  const match = /^@?([A-Za-z0-9_]{3,20})\b\s*(?:[-:|]\s*)?(.*)$/.exec(clean);
  return match ? { usn: match[1], reason: match[2].trim().slice(0, 200) } : null;
}

// Return teks ringkasan hasil impor.
async function importWarnings(text, byId) {
  const rows = String(text).split(/\r?\n/).map(parseLine).filter(Boolean);
  if (!rows.length) return "Tidak ada username yang terbaca. Tulis satu username per baris.";

  const counts = new Map(); // nama -> jumlah peringatan setelah impor
  const unknown = [];
  for (const row of rows.slice(0, 200)) {
    const found = await findRobloxUser(row.usn);
    if (found === null) {
      unknown.push(row.usn);
      continue;
    }
    const user = found.offline ? { id: null, name: row.usn } : found;
    const record = addWarning(user, { reason: row.reason, by: byId, at: Date.now() });
    counts.set(record.name, record.entries.length);
  }

  const lines = [`📥 **Impor selesai:** ${rows.length - unknown.length} peringatan untuk ${counts.size} akun.`];
  const repeat = [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
  if (repeat.length) lines.push(`🚨 **Sudah 2x atau lebih:**\n${repeat.map(([n, c]) => `• **${n}** — ${c} kali`).join("\n")}`);
  if (unknown.length) lines.push(`⚠️ Tidak ditemukan di Roblox (dilewati): ${unknown.map((u) => `\`${u}\``).join(", ")}`);
  if (rows.length > 200) lines.push(`ℹ️ Hanya 200 baris pertama yang diproses.`);
  return lines.join("\n\n").slice(0, 1990);
}

module.exports = { parseLine, importWarnings };
