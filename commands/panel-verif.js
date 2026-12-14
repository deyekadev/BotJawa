const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { buildVerifyPanel } = require("../utils/verify-panel");
const { setVerifyState } = require("../utils/verify-state");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("panel-verif")
    .setDescription("Kirim panel verifikasi member ke channel ini (admin)")
    .setDMPermission(false),

  async execute(interaction) {
    const icon = interaction.guild.iconURL() || interaction.client.user.displayAvatarURL();
    await interaction.channel.send(buildVerifyPanel(icon));
    // Channel ini juga dipakai untuk pengingat harian
    setVerifyState({ channelId: interaction.channelId });
    await interaction.reply({
      content: "✅ Panel verifikasi terkirim. Pengingat harian untuk New Mem juga akan dikirim di channel ini.",
      flags: MessageFlags.Ephemeral,
    });
  },
};
