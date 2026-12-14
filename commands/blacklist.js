const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const config = require("../config");
const { requireAdmin } = require("../utils/admin");
const { listBlacklist, addBlacklist, removeBlacklist } = require("../utils/blacklist-store");
const { applyRole, removeRole } = require("../utils/blacklist-role");

// Ambil ID dari teks: "123456789012345678" atau mention "<@123...>"
const idFrom = (text) => /(\d{17,20})/.exec(String(text))?.[1] || null;

const STATUS = {
  added: "role sudah dipasang",
  has: "sudah punya role-nya",
  absent: "orangnya sedang tidak di server; role akan dipasang otomatis saat dia masuk lagi",
  error: "role gagal dipasang (cek posisi role bot harus di atas role blacklist, dan bot punya izin Manage Roles)",
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName("blacklist")
    .setDescription("Kelola daftar blacklist (otomatis diberi role blacklist) (admin)")
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName("tambah")
        .setDescription("Masukkan ID Discord ke blacklist")
        .addStringOption((o) => o.setName("id").setDescription("ID Discord atau mention").setRequired(true))
        .addStringOption((o) => o.setName("alasan").setDescription("Alasan").setMaxLength(200))
    )
    .addSubcommand((s) =>
      s
        .setName("hapus")
        .setDescription("Keluarkan ID dari blacklist (role-nya ikut dilepas)")
        .addStringOption((o) => o.setName("id").setDescription("ID Discord atau mention").setRequired(true))
    )
    .addSubcommand((s) => s.setName("daftar").setDescription("Lihat semua ID di blacklist")),

  async execute(interaction) {
    if (!(await requireAdmin(interaction))) return;
    const sub = interaction.options.getSubcommand();
    const quiet = { allowedMentions: { parse: [] } };

    if (sub === "daftar") {
      const list = listBlacklist();
      const lines = list
        .slice(-40)
        .map((b) => `• <@${b.id}> \`${b.id}\`${b.reason ? ` — ${b.reason}` : ""} • <t:${Math.floor(b.at / 1000)}:d>`);
      return interaction.reply({
        content: list.length ? `🚫 **Blacklist (${list.length})**\n${lines.join("\n")}`.slice(0, 1990) : "Blacklist masih kosong.",
        ...quiet,
      });
    }

    const id = idFrom(interaction.options.getString("id"));
    if (!id) return interaction.reply({ content: "ID tidak valid. Contoh: `123456789012345678`", flags: MessageFlags.Ephemeral });
    if (id === interaction.client.user.id) return interaction.reply({ content: "Itu ID bot ini.", flags: MessageFlags.Ephemeral });
    await interaction.deferReply();

    if (sub === "tambah") {
      const user = await interaction.client.users.fetch(id).catch(() => null);
      if (!user) return interaction.editReply("⚠️ Tidak ada akun Discord dengan ID itu.");
      const added = addBlacklist(id, {
        reason: interaction.options.getString("alasan") || "",
        by: interaction.user.id,
        at: Date.now(),
        tag: user.tag,
      });
      const status = await applyRole(interaction.guild, id);
      return interaction.editReply({
        content: `${added ? "🚫 Ditambahkan ke blacklist" : "ℹ️ Sudah ada di blacklist"}: <@${id}> (**${user.tag}**)\nRole <@&${config.blacklist.roleId}>: ${STATUS[status]}.`,
        ...quiet,
      });
    }

    const removed = removeBlacklist(id);
    if (removed) await removeRole(interaction.guild, id);
    return interaction.editReply({
      content: removed ? `✅ <@${id}> dikeluarkan dari blacklist dan role-nya dilepas.` : `<@${id}> tidak ada di blacklist.`,
      ...quiet,
    });
  },
};
