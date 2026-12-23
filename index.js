require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client, GatewayIntentBits, Partials, Events, Collection } = require("discord.js");


const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates // pemutar musik (bukan privileged intent)
  ],
  partials: [Partials.Channel, Partials.Message] // Message: supaya edit pesan lama tetap terdeteksi
});


// PENTING: Inisialisasi collection untuk simpan command
client.commands = new Collection();

// ----- Auto Load Commands -----
const commandsPath = path.join(__dirname, "commands");
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith(".js"));

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = require(filePath);
  if (command.data && command.execute) {
    client.commands.set(command.data.name, command);
    console.log(`✅ Command loaded: ${file}`);
  }
}

// ----- Auto Load Events -----
const eventsPath = path.join(__dirname, "events");
const eventFiles = fs.readdirSync(eventsPath).filter(f => f.endsWith(".js"));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);
  if (event.name && event.execute) {
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
    console.log(`✅ Event loaded: ${file}`);
  }
}

// Kalau login gagal (misalnya koneksi ke Discord sedang timeout), matikan proses supaya pm2 menyalakan ulang.
client.login(process.env.TOKEN).catch((error) => {
  console.error("❌ Gagal login ke Discord:", error.message);
  process.exit(1);
});