const config = require("../config");
const { isBlacklistedMember } = require("./blacklist-check");

// True kalau member punya role Sobat Cidro DAN New Mem sekaligus.
function needsCleanup(member) {
  const { newMember, sobatCidro } = config.roles;
  const roles = member?.roles?.cache;
  if (!roles) return false;
  return roles.has(newMember) && roles.has(sobatCidro);
}

// True kalau member lama (masuk sebelum batas pindahan) masih New Mem dan belum Sobat Cidro.
function needsMigration(member) {
  const { newMember, sobatCidro, newMemberMigrateBefore } = config.roles;
  const roles = member?.roles?.cache;
  if (!roles || !newMemberMigrateBefore) return false;
  if (isBlacklistedMember(member)) return false; // member blacklist tidak ikut dipindah ke Sobat Cidro
  const cutoff = Date.parse(newMemberMigrateBefore);
  if (!member.joinedTimestamp || Number.isNaN(cutoff) || member.joinedTimestamp >= cutoff) return false;
  return roles.has(newMember) && !roles.has(sobatCidro);
}

// Hapus role New Mem hanya jika member juga punya Sobat Cidro.
// Return true kalau role berhasil dihapus, false kalau tidak perlu.
async function cleanupMember(member, reason = "Sudah punya Sobat Cidro") {
  if (!needsCleanup(member)) return false;
  await member.roles.remove(config.roles.newMember, reason);
  return true;
}

// Pindahkan member lama dari New Mem ke Sobat Cidro, atau bersihkan role dobel.
// Return "migrated" | "cleaned" | null (tidak ada yang perlu dilakukan).
async function processMember(member) {
  const { newMember, sobatCidro } = config.roles;
  if (needsMigration(member)) {
    await member.roles.add(sobatCidro, "Pindahan member lama New Mem -> Sobat Cidro");
    await member.roles.remove(newMember, "Pindahan member lama New Mem -> Sobat Cidro");
    return "migrated";
  }
  return (await cleanupMember(member)) ? "cleaned" : null;
}

const needsWork = (member) => needsCleanup(member) || needsMigration(member);

module.exports = { needsCleanup, needsMigration, needsWork, cleanupMember, processMember };
