const config = require("../config");
const { listBlacklist } = require("./blacklist-store");
const { isBlacklistedMember, stripSobat } = require("./blacklist-check");

const roleId = () => config.blacklist?.roleId;

// Pasang role blacklist ke member (kalau belum punya). Return "added" | "has" | "absent" | "error".
async function applyRole(guild, userId) {
  try {
    const member = await guild.members.fetch({ user: userId, force: false }).catch((e) => {
      if (e.code === 10007 || e.code === 10013) return null; // tidak ada di server
      throw e;
    });
    if (!member) return "absent";
    if (member.roles.cache.has(roleId())) return "has";
    await member.roles.add(roleId(), "ID ada di blacklist");
    return "added";
  } catch (error) {
    console.error(`Blacklist: gagal memasang role ke ${userId}:`, error.message);
    return "error";
  }
}

// Lepas role blacklist (dipakai saat ID dihapus dari daftar).
async function removeRole(guild, userId) {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (member?.roles.cache.has(roleId())) await member.roles.remove(roleId(), "Dihapus dari blacklist").catch(() => {});
}

// Periksa semua ID blacklist di satu server. Ambil data member terbaru dari Discord (tanpa butuh intent Server Members).
async function sweep(guild) {
  for (const { id } of listBlacklist()) {
    const member = await guild.members.fetch({ user: id, force: true }).catch(() => null);
    if (!member) continue;
    if (!member.roles.cache.has(roleId())) await applyRole(guild, id);
    await stripSobat(member).catch((e) => console.error(`Blacklist: gagal melepas Sobat Cidro dari ${id}:`, e.message));
  }
}

// Dipanggil saat ada aktivitas member (kirim pesan, masuk voice): kalau dia di blacklist,
// pasang role blacklist dan lepas Sobat Cidro.
async function checkMember(member) {
  if (!member || !roleId() || !isBlacklistedMember(member)) return;
  if (!member.roles.cache.has(roleId())) await applyRole(member.guild, member.id);
  await stripSobat(member).catch((e) => console.error(`Blacklist: gagal melepas Sobat Cidro dari ${member.id}:`, e.message));
}

module.exports = { applyRole, removeRole, sweep, checkMember };
