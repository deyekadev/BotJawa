const { MessageFlags } = require("discord.js");
const config = require("../config");
const { VERIFY_BUTTON_ID } = require("../utils/verify-panel");
const { isBlacklistedMember, stripSobat } = require("../utils/blacklist-check");

// Tombol "Verifikasi": beri Sobat Cidro, lepas New Mem. Boleh diklik semua member (bukan khusus admin).
module.exports = {
  name: "interactionCreate",
  async execute(interaction) {
    if (!interaction.isButton() || interaction.customId !== VERIFY_BUTTON_ID || !interaction.inGuild()) return;
    const reply = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
    const { newMember, sobatCidro } = config.roles;

    try {
      const member = await interaction.guild.members.fetch(interaction.user.id);
      // Member blacklist (lewat daftar /blacklist atau punya role blacklist) tidak boleh verifikasi
      if (isBlacklistedMember(member)) {
        await stripSobat(member).catch(() => {});
        return reply("⛔ Akunmu ada di blacklist, tidak bisa verifikasi. Hubungi admin.");
      }
      if (member.roles.cache.has(sobatCidro)) {
        if (member.roles.cache.has(newMember)) await member.roles.remove(newMember, "Verifikasi (role dobel)").catch(() => {});
        return reply("Kamu sudah terverifikasi. 👍");
      }

      await member.roles.add(sobatCidro, "Verifikasi lewat panel");
      if (member.roles.cache.has(newMember)) await member.roles.remove(newMember, "Verifikasi lewat panel");
      return reply("✅ **Verifikasi berhasil!** Selamat datang di Cidro Janji, sekarang kamu bisa melihat semua channel. 🎉");
    } catch (error) {
      console.error("[VERIFIKASI]", error.message);
      return reply("❌ Verifikasi gagal. Lapor ke admin ya (role bot harus di atas role Sobat Cidro & New Mem).").catch(() => {});
    }
  },
};
