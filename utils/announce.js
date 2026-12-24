const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");

// Data /ann yang menunggu isi dari jendela isian (per admin, kedaluwarsa 15 menit).
const pending = new Map(); // userId -> { channelId, roleId, image, at }
const TTL_MS = 15 * 60 * 1000;

function savePending(userId, data) {
  pending.set(userId, { ...data, at: Date.now() });
}

function takePending(userId) {
  const data = pending.get(userId);
  pending.delete(userId);
  return data && Date.now() - data.at < TTL_MS ? data : null;
}

// Tag role di atas pengumuman. Role @everyone punya ID sama dengan ID server.
function mentionFor(roleId, guildId) {
  if (!roleId) return { content: undefined, allowedMentions: { parse: [] } };
  if (roleId === guildId) return { content: "@everyone", allowedMentions: { parse: ["everyone"] } };
  return { content: `<@&${roleId}>`, allowedMentions: { roles: [roleId] } };
}

// Susun pesan pengumuman siap kirim.
function buildAnnouncement({ title, body, roleId, guildId, image, author }) {
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setDescription(body)
    .setFooter({ text: `📢 Diumumkan oleh ${author}` })
    .setTimestamp();
  if (title) embed.setTitle(title);

  const files = [];
  if (image) {
    // Gambar diunggah ulang ke pesan supaya tidak hilang saat link lampiran Discord kedaluwarsa
    files.push({ attachment: image.url, name: image.name });
    embed.setImage(`attachment://${image.name}`);
  }
  return { ...mentionFor(roleId, guildId), embeds: [embed], files };
}

// Izin bot yang kurang di channel tujuan. Return daftar nama izin (kosong = aman).
function missingPermissions(channel, me, needFiles) {
  const perms = channel.permissionsFor(me);
  const need = [
    [PermissionFlagsBits.ViewChannel, "View Channel"],
    [PermissionFlagsBits.SendMessages, "Send Messages"],
    [PermissionFlagsBits.EmbedLinks, "Embed Links"],
  ];
  if (needFiles) need.push([PermissionFlagsBits.AttachFiles, "Attach Files"]);
  return need.filter(([flag]) => !perms?.has(flag)).map(([, name]) => name);
}

// Apakah tag role benar-benar membunyikan notifikasi?
function canPing(role, me, channel) {
  if (!role) return true;
  if (role.mentionable && role.id !== role.guild.id) return true;
  return Boolean(channel.permissionsFor(me)?.has(PermissionFlagsBits.MentionEveryone));
}

module.exports = { savePending, takePending, buildAnnouncement, missingPermissions, canPing };
