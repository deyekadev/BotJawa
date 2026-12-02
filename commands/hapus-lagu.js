const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { requireAdmin } = require("../utils/admin");
const { resolveTrack, trackTitle } = require("../utils/music-library");
const { deleteTrack } = require("../utils/music-files");

// Autocomplete-nya ditangani di events/music-interactions.js
module.exports = {
  data: new SlashCommandBuilder()
    .setName("hapus-lagu")
    .setDescription("Hapus satu lagu dari folder musik bot (admin)")
    .setDMPermission(false)
    .addStringOption((o) => o.setName("lagu").setDescription("Ketik judul lagu").setAutocomplete(true).setRequired(true)),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const name = resolveTrack(interaction.options.getString("lagu"));
    const ok = name && deleteTrack(name);
    await interaction.reply({
      content: ok ? `🗑️ Dihapus: **${trackTitle(name)}**` : "⚠️ Lagu itu tidak ditemukan.",
      flags: MessageFlags.Ephemeral,
    });
  },
};
