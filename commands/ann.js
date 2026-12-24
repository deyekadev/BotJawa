const {
  ActionRowBuilder,
  ChannelType,
  MessageFlags,
  ModalBuilder,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");
const { savePending } = require("../utils/announce");

const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp)$/i;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ann")
    .setDescription("Kirim pengumuman ke channel lewat bot (admin)")
    .setDMPermission(false)
    .addChannelOption((o) =>
      o
        .setName("channel")
        .setDescription("Channel tujuan pengumuman")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true)
    )
    .addRoleOption((o) => o.setName("role").setDescription("Role yang di-tag (boleh @everyone)"))
    .addAttachmentOption((o) => o.setName("gambar").setDescription("Gambar untuk pengumuman (opsional)")),

  async execute(interaction) {
    const channel = interaction.options.getChannel("channel");
    const role = interaction.options.getRole("role");
    const gambar = interaction.options.getAttachment("gambar");

    if (gambar && !IMAGE_TYPES.test(gambar.contentType || "")) {
      return interaction.reply({ content: "⚠️ File gambar harus PNG, JPG, GIF, atau WEBP.", flags: MessageFlags.Ephemeral });
    }

    savePending(interaction.user.id, {
      channelId: channel.id,
      roleId: role?.id || null,
      image: gambar ? { url: gambar.url, name: gambar.name.replace(/[^\w.-]/g, "_") } : null,
    });

    const judul = new TextInputBuilder()
      .setCustomId("judul")
      .setLabel("Judul (opsional)")
      .setStyle(TextInputStyle.Short)
      .setMaxLength(256)
      .setRequired(false);
    const isi = new TextInputBuilder()
      .setCustomId("isi")
      .setLabel("Isi pengumuman")
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(4000)
      .setRequired(true);

    await interaction.showModal(
      new ModalBuilder()
        .setCustomId("ann:modal")
        .setTitle(`Pengumuman ke #${channel.name}`.slice(0, 45))
        .addComponents(new ActionRowBuilder().addComponents(judul), new ActionRowBuilder().addComponents(isi))
    );
  },
};
