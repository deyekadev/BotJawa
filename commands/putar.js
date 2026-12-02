const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { requestTrack } = require("../utils/music-actions");

// Autocomplete-nya ditangani di events/music-interactions.js
module.exports = {
  data: new SlashCommandBuilder()
    .setName("putar")
    .setDescription("Cari dan putar lagu di voice channel")
    .setDMPermission(false)
    .addStringOption((o) =>
      o.setName("lagu").setDescription("Ketik judul lagu").setAutocomplete(true).setRequired(true)
    ),

  async execute(interaction) {
    const result = await requestTrack(interaction, interaction.options.getString("lagu"));
    await interaction.reply({
      content: result.ok ? `✅ Ditambahkan: **${result.title}**` : `⚠️ ${result.message}`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
