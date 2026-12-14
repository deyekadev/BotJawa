const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { buildVerifyPanel } = require("../utils/verify-panel");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("panel-verif")
    .setDescription("Kirim panel verifikasi member ke channel ini (admin)")
    .setDMPermission(false),

  async execute(interaction) {
    const icon = interaction.guild.iconURL() || interaction.client.user.displayAvatarURL();
    await interaction.channel.send(buildVerifyPanel(icon));
    await interaction.reply({ content: "✅ Panel verifikasi terkirim.", flags: MessageFlags.Ephemeral });
  },
};
