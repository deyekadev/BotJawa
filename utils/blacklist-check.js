const config = require("../config");
const { isBlacklisted } = require("./blacklist-store");

// True kalau member di-blacklist: ID-nya ada di daftar /blacklist, ATAU dia punya role blacklist
// (misalnya role-nya dipasang manual oleh admin tanpa /blacklist tambah).
function isBlacklistedMember(member) {
  if (!member) return false;
  const roleId = config.blacklist?.roleId;
  return isBlacklisted(member.id) || Boolean(roleId && member.roles?.cache?.has(roleId));
}

// Lepas role Sobat Cidro dari member blacklist. Return true kalau ada yang dilepas.
async function stripSobat(member) {
  const sobat = config.roles.sobatCidro;
  if (!member?.roles?.cache?.has(sobat)) return false;
  await member.roles.remove(sobat, "Member blacklist tidak boleh punya Sobat Cidro");
  return true;
}

module.exports = { isBlacklistedMember, stripSobat };
