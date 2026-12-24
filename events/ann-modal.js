const { MessageFlags } = require("discord.js");
const { isAdmin } = require("../utils/admin");
const { takePending, buildAnnouncement, missingPermissions, canPing } = require("../utils/announce");

// Jendela isian /ann dikirim: kirim pengumuman ke channel yang dipilih.
module.exports = {
  name: "interactionCreate",
  async execute(interaction) {
    if (!interaction.isModalSubmit() || interaction.customId !== "ann:modal") return;
    const reply = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});

    if (!isAdmin(interaction)) return reply("⛔ Kamu tidak punya izin untuk memakai command ini.");
    const data = takePending(interaction.user.id);
    if (!data) return reply("⌛ Waktunya habis. Ulangi `/ann`.");

    const channel = await interaction.guild.channels.fetch(data.channelId).catch(() => null);
    if (!channel) return reply("⚠️ Channel tujuan tidak ditemukan.");

    const me = interaction.guild.members.me;
    const missing = missingPermissions(channel, me, Boolean(data.image));
    if (missing.length) return reply(`⚠️ Bot belum punya izin di <#${channel.id}>: **${missing.join(", ")}**.`);

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const role = data.roleId ? await interaction.guild.roles.fetch(data.roleId).catch(() => null) : null;
      const message = await channel.send(
        buildAnnouncement({
          title: interaction.fields.getTextInputValue("judul").trim(),
          body: interaction.fields.getTextInputValue("isi"),
          roleId: data.roleId,
          guildId: interaction.guildId,
          image: data.image,
          author: interaction.member?.displayName || interaction.user.username,
        })
      );
      const note = canPing(role, me, channel)
        ? ""
        : "\n-# Tag role-nya muncul tapi tidak membunyikan notifikasi: beri bot izin **Mention @everyone, @here and All Roles**, atau buat role itu bisa di-mention.";
      return interaction.editReply(`✅ Pengumuman terkirim: ${message.url}${note}`);
    } catch (error) {
      console.error("[ANN]", error.message);
      return interaction.editReply("❌ Gagal mengirim pengumuman. Coba lagi, atau cek izin bot di channel itu.");
    }
  },
};
