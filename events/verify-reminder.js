const { Events } = require("discord.js");
const { maybeSendReminder } = require("../utils/verify-reminder");

// Cek tiap menit apakah pengingat verifikasi hari ini sudah waktunya dikirim.
module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    const run = () => maybeSendReminder(client).catch((e) => console.error("[VERIFIKASI] Pengingat gagal:", e.message));
    await run();
    setInterval(run, 60 * 1000);
  },
};
