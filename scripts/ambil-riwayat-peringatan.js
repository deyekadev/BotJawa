// Ambil semua username dari riwayat channel peringatan, lalu simpan ke riwayat-peringatan.txt.
// File itu kemudian dilampirkan ke pesan "@bot impor" di channel peringatan.
//
// Syarat: Message Content Intent dinyalakan di Developer Portal (menu Bot) selama skrip ini dijalankan.
// Jalankan: node scripts/ambil-riwayat-peringatan.js
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client, GatewayIntentBits } = require("discord.js");
const config = require("../config");
const { parseLine } = require("../utils/warnings-import");

const channelId = config.warnings?.channelId;
const out = path.join(__dirname, "..", "riwayat-peringatan.txt");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

client.once("ready", async () => {
  try {
    const channel = await client.channels.fetch(channelId);
    const messages = [];
    let before;
    // Ambil pesan 100 demi 100 sampai habis
    for (;;) {
      const batch = await channel.messages.fetch({ limit: 100, before });
      if (!batch.size) break;
      messages.push(...batch.values());
      before = batch.last().id;
      process.stdout.write(`\rMembaca pesan... ${messages.length}`);
    }
    console.log();

    const human = messages.filter((m) => !m.author.bot).reverse(); // urut dari yang paling lama
    if (human.length && human.every((m) => !m.content)) {
      throw new Error("Isi pesan kosong semua. Message Content Intent belum menyala di Developer Portal.");
    }

    const lines = [];
    for (const m of human) {
      for (const line of m.content.split(/\r?\n/)) {
        const row = parseLine(line);
        if (row && !["impor", "cek", "hapus"].includes(row.usn.toLowerCase())) {
          lines.push(`${row.usn} ${row.reason}`.trim());
        }
      }
    }
    fs.writeFileSync(out, lines.join("\n"));
    console.log(`✅ ${lines.length} baris dari ${human.length} pesan disimpan ke riwayat-peringatan.txt`);
    console.log("Cek isinya dulu, hapus baris yang bukan username, lalu lampirkan ke pesan: @bot impor");
  } catch (error) {
    console.error("❌", error.message);
  } finally {
    client.destroy();
  }
});

client.login(process.env.TOKEN).catch((e) => console.error("❌ Gagal login:", e.message));
