const { needsWork, processMember } = require("./newmem");

// Kalau gagal (misalnya role bot terlalu rendah), jangan coba lagi di setiap pesan.
// Coba ulang paling cepat setelah jeda ini.
const RETRY_AFTER_MS = 10 * 60 * 1000;
const failedAt = new Map();

// Dipanggil saat member aktif (chat / masuk voice).
async function runNewMem(member) {
  if (!member || member.user?.bot || !needsWork(member)) return;

  const last = failedAt.get(member.id);
  if (last && Date.now() - last < RETRY_AFTER_MS) return;

  try {
    const done = await processMember(member);
    failedAt.delete(member.id);
    if (done === "migrated") console.log(`[NEW MEM] ${member.user?.tag} dipindah ke Sobat Cidro`);
    if (done === "cleaned") console.log(`[NEW MEM] Dihapus dari ${member.user?.tag} (sudah punya Sobat Cidro)`);
  } catch (err) {
    failedAt.set(member.id, Date.now());
    console.error(`[NEW MEM] Gagal mengubah role ${member.user?.tag}:`, err.message);
  }
}

module.exports = { runNewMem };
