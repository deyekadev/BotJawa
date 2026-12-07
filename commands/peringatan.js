const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const config = require("../config");
const { requireAdmin } = require("../utils/admin");
const { warn, check, remove } = require("../utils/warnings-actions");

const usnOption = (o) => o.setName("usn").setDescription("Username Roblox").setRequired(true).setMaxLength(20);

module.exports = {
  data: new SlashCommandBuilder()
    .setName("peringatan")
    .setDescription("Catat dan cek peringatan untuk username Roblox (admin)")
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName("tambah")
        .setDescription("Catat peringatan baru")
        .addStringOption(usnOption)
        .addStringOption((o) => o.setName("alasan").setDescription("Alasan peringatan").setMaxLength(200))
    )
    .addSubcommand((s) => s.setName("cek").setDescription("Lihat berapa kali sudah diperingatkan").addStringOption(usnOption))
    .addSubcommand((s) =>
      s
        .setName("hapus")
        .setDescription("Hapus peringatan terakhir (atau semuanya)")
        .addStringOption(usnOption)
        .addBooleanOption((o) => o.setName("semua").setDescription("Hapus semua peringatan orang ini"))
    ),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;

    const channelId = config.warnings?.channelId;
    if (channelId && interaction.channelId !== channelId) {
      return interaction.reply({ content: `Command ini hanya bisa dipakai di <#${channelId}>.`, flags: MessageFlags.Ephemeral });
    }

    const sub = interaction.options.getSubcommand();
    const usn = interaction.options.getString("usn");
    const quiet = { allowedMentions: { parse: [] } };

    if (sub === "tambah") {
      // Balasan awal hanya terlihat oleh admin; peringatan ke-2 dst. juga diumumkan di channel
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const result = await warn(usn, interaction.options.getString("alasan"), interaction.user.id);
      if (result.count === 1) return interaction.editReply("✅ Peringatan pertama dicatat.");
      if (result.count === 0) return interaction.editReply({ content: result.content, ...quiet });
      await interaction.editReply("✅ Dicatat.");
      return interaction.followUp({ content: result.content, ...quiet });
    }

    await interaction.deferReply();
    const content = sub === "cek" ? await check(usn) : await remove(usn, interaction.options.getBoolean("semua") ?? false);
    await interaction.editReply({ content, ...quiet });
  },
};
