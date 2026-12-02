const { Client, Events, GatewayIntentBits } = require("discord.js");
const { addWorker } = require("../utils/music-workers");
const { handleBotVoiceUpdate } = require("../utils/music-player");

// Saat bot utama siap: daftarkan sebagai pemutar, lalu login semua bot tambahan.
// Token bot tambahan dibaca dari variabel TOKEN_MUSIK_2, TOKEN_MUSIK_3, ... (di Railway: tab Variables).
module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(mainClient) {
    addWorker({ id: "main", name: mainClient.user.username, client: mainClient });

    const keys = Object.keys(process.env)
      .filter((k) => /^TOKEN_MUSIK_\d+$/.test(k))
      .sort((a, b) => Number(a.split("_")[2]) - Number(b.split("_")[2]));

    for (const key of keys) {
      const token = process.env[key];
      if (!token) continue;

      const id = key.toLowerCase();
      const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });
      client.on("error", (err) => console.error(`[${key}]`, err.message));
      client.on(Events.VoiceStateUpdate, (oldState, newState) => {
        if (newState.id === client.user.id) handleBotVoiceUpdate(id, newState);
      });
      client.once(Events.ClientReady, (ready) => {
        addWorker({ id, name: ready.user.username, client: ready });
        console.log(`🎵 Bot musik tambahan siap: ${ready.user.tag} (${key})`);
      });
      client.login(token).catch((err) => console.error(`Gagal login ${key}: ${err.message}`));
    }
    if (!keys.length) console.log("ℹ️ Tidak ada TOKEN_MUSIK_n: musik hanya memakai satu bot.");
  },
};
