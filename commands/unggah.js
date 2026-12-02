const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { requireAdmin } = require("../utils/admin");
const { saveAttachment } = require("../utils/music-files");

const SLOTS = 5;

module.exports = {
  data: (() => {
    const builder = new SlashCommandBuilder()
      .setName("unggah")
      .setDescription("Unggah file lagu ke folder musik bot (admin)")
      .setDMPermission(false);
    for (let i = 1; i <= SLOTS; i++) {
      builder.addAttachmentOption((o) => o.setName(`file${i}`).setDescription(`File lagu ${i}`).setRequired(i === 1));
    }
    return builder.addBooleanOption((o) => o.setName("timpa").setDescription("Ganti file kalau namanya sudah ada"));
  })(),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const overwrite = interaction.options.getBoolean("timpa") ?? false;
    const lines = [];
    for (let i = 1; i <= SLOTS; i++) {
      const attachment = interaction.options.getAttachment(`file${i}`);
      if (!attachment) continue;
      try {
        lines.push((await saveAttachment(attachment, { overwrite })).message);
      } catch (error) {
        console.error(error);
        lines.push(`\`${attachment.name}\`: gagal disimpan.`);
      }
    }
    await interaction.editReply(lines.join("\n") || "Tidak ada file.");
  },
};
