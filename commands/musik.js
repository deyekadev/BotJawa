const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { requireAdmin } = require("../utils/admin");
const { buildPanel } = require("../utils/music-panel");
const { getStates, setPanel } = require("../utils/music-player");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("musik")
    .setDescription("Kirim panel pemutar musik ke channel ini (admin)")
    .setDMPermission(false),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const avatar = interaction.client.user.displayAvatarURL();
    const message = await interaction.channel.send(buildPanel(getStates(interaction.guildId), avatar));
    setPanel(interaction.guildId, message, avatar);
    await interaction.reply({ content: "✅ Panel musik terkirim.", flags: MessageFlags.Ephemeral });
  },
};
