const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { lookupCatalog } = require("../utils/roblox-catalog");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("emote")
    .setDescription("Ambil ID dan nama emote dari link Marketplace Roblox")
    .setDMPermission(false)
    .addStringOption((o) =>
      o.setName("link").setDescription("Link emote (boleh beberapa, pisahkan dengan spasi)").setRequired(true)
    ),

  async execute(interaction) {
    const text = interaction.options.getString("link");
    await interaction.deferReply();

    const items = await lookupCatalog(text);
    if (!items.length) {
      return interaction.editReply({
        content: "⚠️ Link tidak dikenali. Contoh: `https://www.roblox.com/catalog/81985163986024/TocToc-Dance`",
      });
    }

    const lines = items.map((item) => {
      const anim = item.animIds.length
        ? item.animIds.map((a) => `🎬 \`rbxassetid://${a}\``).join("\n")
        : `🎬 AnimationId tidak bisa diambil (${item.animError})`;
      return `🕺 **${item.name}**\n${anim}\n🛒 ID katalog: \`${item.id}\``;
    });
    await interaction.editReply({ content: lines.join("\n\n"), allowedMentions: { parse: [] } });
  },
};
