// Logika peringatan yang dipakai bersama oleh /peringatan dan pesan mention bot.
const { findRobloxUser } = require("./roblox-users");
const { getRecord, addWarning, removeWarnings } = require("./warnings-store");
const { addedMessage, checkMessage } = require("./warnings-format");

const OFFLINE_NOTE = "\n-# Roblox sedang tidak bisa dihubungi, dicocokkan dari username saja.";

// Cocokkan username ke akun Roblox. Return { user, note } atau { error }.
async function resolve(typed, mustExist) {
  const name = String(typed).trim().replace(/^@/, "");
  const found = await findRobloxUser(name);
  if (found === null && mustExist) return { error: `⚠️ Username Roblox **${name}** tidak ditemukan. Cek lagi ejaannya.` };
  if (!found || found.offline) return { user: { id: null, name }, note: found?.offline ? OFFLINE_NOTE : "" };
  return { user: found, note: "" };
}

// Catat peringatan. Return { count, content } (count = 0 kalau gagal, content = pesan error).
async function warn(typed, reason, byId, at = Date.now()) {
  const r = await resolve(typed, true);
  if (r.error) return { count: 0, content: r.error };
  const record = addWarning(r.user, { reason: reason || "", by: byId, at });
  return { count: record.entries.length, content: addedMessage(record, r.user) + r.note };
}

async function check(typed) {
  const r = await resolve(typed, false);
  return checkMessage(getRecord(r.user), r.user, r.user.name) + r.note;
}

async function remove(typed, all) {
  const r = await resolve(typed, false);
  const record = removeWarnings(r.user, all);
  if (!record) return `**${r.user.name}** tidak punya catatan peringatan.`;
  return all || !record.entries.length
    ? `🗑️ Semua peringatan **${record.name}** dihapus.`
    : `🗑️ Peringatan terakhir **${record.name}** dihapus. Sisa: **${record.entries.length}**.`;
}

module.exports = { warn, check, remove };
