const { Events } = require("discord.js");
const config = require("../config");
const { sweep } = require("../utils/blacklist-role");

// Saat bot menyala, lalu tiap beberapa detik: pasang lagi role blacklist ke ID yang masuk server lagi.
// (Bot tidak punya intent Server Members, jadi tidak diberi tahu saat ada yang join; karena itu dicek berkala.)
module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    if (!config.blacklist?.roleId) return;
    const run = async () => {
      for (const guild of client.guilds.cache.values()) await sweep(guild).catch((e) => console.error("Blacklist:", e.message));
    };
    await run();
    setInterval(run, (config.blacklist.checkSeconds || 60) * 1000);
  },
};
