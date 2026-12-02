const { MessageFlags } = require("discord.js");
const {
  getStates,
  getStateForChannel,
  pickIdleWorker,
  setPanel,
  connect,
  moveTo,
  enqueue,
} = require("./music-player");
const { isAdmin } = require("./admin");
const { resolveTrack, trackPath, trackTitle } = require("./music-library");

const EPHEMERAL = MessageFlags.Ephemeral;

// Bot boleh dipindah kalau channelnya sekarang tidak ada pendengar, atau yang meminta admin.
function canMove(interaction, st) {
  const channel = interaction.guild.channels.cache.get(st.channelId);
  const listeners = channel ? channel.members.filter((m) => !m.user.bot).size : 0;
  return listeners === 0 || isAdmin(interaction);
}

// Pindahkan bot `st` ke voice channel pemakai. Return { ok: true } atau { ok: false, message }.
async function moveBot(interaction, st, voiceChannel) {
  if (!canMove(interaction, st)) {
    return {
      ok: false,
      message: `Bot sedang dipakai di <#${st.channelId}> dan masih ada yang mendengarkan. Tunggu sampai kosong, atau minta admin memindahkannya.`,
    };
  }
  try {
    await moveTo(st, voiceChannel);
    return { ok: true };
  } catch (error) {
    console.error(error);
    return { ok: false, message: "Gagal pindah voice. Pastikan bot punya izin Connect & Speak di channel itu." };
  }
}

// Cari pemutar untuk voice channel pemakai: yang sudah ada di sana, atau bot menganggur,
// atau (kalau semua terpakai) bot yang channelnya kosong. Return { ok, st } atau { ok: false, message }.
async function findPlayerFor(interaction, voiceChannel) {
  const existing = getStateForChannel(interaction.guildId, voiceChannel.id);
  if (existing) return { ok: true, st: existing };

  const worker = pickIdleWorker(interaction.guild);
  if (worker) {
    try {
      return { ok: true, st: await connect(voiceChannel, worker) };
    } catch (error) {
      console.error(error);
      return { ok: false, message: `Gagal masuk voice dengan ${worker.name}. Pastikan bot itu punya izin Connect & Speak.` };
    }
  }

  const active = getStates(interaction.guildId);
  if (!active.length) {
    return { ok: false, message: "Tidak ada bot musik yang tersedia di server ini." };
  }
  const movable = active.find((st) => canMove(interaction, st));
  if (!movable) {
    const where = active.map((st) => `<#${st.channelId}>`).join(", ");
    return { ok: false, message: `Semua bot musik sedang dipakai (${where}). Tunggu sampai salah satunya kosong.` };
  }
  const moved = await moveBot(interaction, movable, voiceChannel);
  return moved.ok ? { ok: true, st: movable } : moved;
}

// Tambahkan lagu ke antrean bot di voice channel pemakai atas permintaan `interaction`.
// `value` = kode lagu, nama file, atau judul yang diketik.
// Return { ok: true, title } atau { ok: false, message } (pesan siap ditampilkan ke pengguna).
async function requestTrack(interaction, value, panelMessage = null) {
  const voiceChannel = interaction.member?.voice?.channel;
  if (!voiceChannel) return { ok: false, message: "Masuk ke voice channel dulu ya." };

  const name = resolveTrack(value);
  if (!name || !trackPath(name)) return { ok: false, message: "File lagu itu tidak ditemukan." };

  const found = await findPlayerFor(interaction, voiceChannel);
  if (!found.ok) return found;

  if (panelMessage) setPanel(interaction.guildId, panelMessage, interaction.client.user.displayAvatarURL());
  enqueue(found.st, name, interaction.user.id);
  return { ok: true, title: trackTitle(name) };
}

module.exports = { requestTrack, moveBot, canMove, EPHEMERAL };
