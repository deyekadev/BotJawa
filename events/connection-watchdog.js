const { Events, Status } = require("discord.js");

// Penjaga koneksi: kalau bot kehilangan koneksi ke Discord atau token-nya terlepas lebih dari
// beberapa menit, matikan proses supaya pm2 menyalakan ulang bot dengan koneksi baru.
const CHECK_EVERY_MS = 60 * 1000;
const MAX_BAD_CHECKS = 3; // 3 kali berturut-turut = sekitar 3 menit

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    let bad = 0;
    setInterval(() => {
      const healthy = Boolean(client.token) && client.isReady() && client.ws.status === Status.Ready;
      bad = healthy ? 0 : bad + 1;
      if (bad >= MAX_BAD_CHECKS) {
        console.error(`❌ Koneksi ke Discord bermasalah ${bad} menit berturut-turut. Menyalakan ulang bot...`);
        process.exit(1);
      }
    }, CHECK_EVERY_MS).unref();
  },
};
