const {
  AudioPlayerStatus,
  NoSubscriberBehavior,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
} = require("@discordjs/voice");
const config = require("../config");
const { trackPath } = require("./music-library");
const { buildPanel, pageOf } = require("./music-panel");
const { getWorkers } = require("./music-workers");

// Satu pemutar per (server, bot). Kunci: "idServer:idBot".
// st = { key, guildId, worker, channelId, connection, player, queue, current, loop, skipped, idleTimer, emptyTimer }
const states = new Map();
// Panel yang terakhir dipakai di tiap server, supaya bisa diperbarui saat lagu berganti.
const panels = new Map(); // guildId -> { message, avatar }

const keyOf = (guildId, workerId) => `${guildId}:${workerId}`;

function getStates(guildId) {
  return [...states.values()].filter((s) => s.guildId === guildId);
}

function getStateForChannel(guildId, channelId) {
  return getStates(guildId).find((s) => s.channelId === channelId);
}

// Bot yang menganggur: belum dipakai di server ini, dan sudah ada di server ini.
function pickIdleWorker(guild) {
  return getWorkers().find((w) => !states.has(keyOf(guild.id, w.id)) && w.client.guilds.cache.has(guild.id));
}

// --- Panel ---

function setPanel(guildId, message, avatar) {
  const current = panels.get(guildId);
  panels.set(guildId, { message, avatar: avatar ?? current?.avatar ?? null });
}

function refreshPanel(guildId) {
  const panel = panels.get(guildId);
  if (!panel) return;
  panel.message.edit(buildPanel(getStates(guildId), panel.avatar, pageOf(panel.message))).catch(() => {});
}

// --- Siklus hidup ---

function clearIdle(st) {
  clearTimeout(st.idleTimer);
  st.idleTimer = null;
}

// Hentikan satu pemutar, keluar dari voice, dan perbarui panel.
function destroy(st) {
  if (states.get(st.key) !== st) return;
  states.delete(st.key);
  clearIdle(st);
  clearTimeout(st.emptyTimer);
  st.queue.length = 0;
  st.current = null;
  st.player.removeAllListeners();
  st.player.stop(true);
  if (st.connection.state.status !== VoiceConnectionStatus.Destroyed) st.connection.destroy();
  refreshPanel(st.guildId);
}

function playNext(st) {
  if (states.get(st.key) !== st) return;
  clearIdle(st);

  // Mode ulang: putar lagu yang sama lagi (kecuali baru saja dilewati)
  if (st.loop && st.current && !st.skipped) {
    const file = trackPath(st.current.name);
    if (file) {
      st.current.startedAt = Date.now();
      st.player.play(createAudioResource(file));
      refreshPanel(st.guildId);
      return;
    }
  }
  st.skipped = false;

  while (st.queue.length) {
    const item = st.queue.shift();
    const file = trackPath(item.name);
    if (!file) continue; // file sudah dihapus: lewati
    st.current = { ...item, startedAt: Date.now() };
    st.player.play(createAudioResource(file));
    refreshPanel(st.guildId);
    return;
  }

  st.current = null;
  refreshPanel(st.guildId);
  st.idleTimer = setTimeout(() => destroy(st), config.music.idleLeaveSeconds * 1000);
}

// Adapter suara milik bot (worker) untuk server tertentu.
function adapterFor(worker, guildId) {
  const guild = worker.client.guilds.cache.get(guildId);
  if (!guild) throw new Error(`Bot ${worker.name} tidak ada di server ini.`);
  return guild.voiceAdapterCreator;
}

// Gabungkan `worker` ke voice channel (atau pakai pemutarnya kalau sudah ada).
async function connect(voiceChannel, worker) {
  const guildId = voiceChannel.guild.id;
  const key = keyOf(guildId, worker.id);
  if (states.has(key)) return states.get(key);

  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId,
    group: worker.id,
    adapterCreator: adapterFor(worker, guildId),
    selfDeaf: true,
  });
  const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
  const st = {
    key,
    guildId,
    worker,
    channelId: voiceChannel.id,
    connection,
    player,
    queue: [],
    current: null,
    loop: false,
    skipped: false,
    idleTimer: null,
    emptyTimer: null,
  };
  states.set(key, st);
  connection.subscribe(player);

  player.on(AudioPlayerStatus.Idle, () => playNext(st));
  player.on("error", (err) => {
    console.error("Error pemutar musik:", err.message);
    playNext(st);
  });
  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      destroy(st);
    }
  });

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 15000);
  } catch (err) {
    destroy(st);
    throw err;
  }
  return st;
}

// Pindahkan bot ke voice channel lain tanpa menghentikan lagu dan antrean.
async function moveTo(st, voiceChannel) {
  joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: st.guildId,
    group: st.worker.id,
    adapterCreator: adapterFor(st.worker, st.guildId),
    selfDeaf: true,
  });
  st.channelId = voiceChannel.id;
  clearTimeout(st.emptyTimer);
  st.emptyTimer = null;
  await entersState(st.connection, VoiceConnectionStatus.Ready, 15000);
  refreshPanel(st.guildId);
}

// --- Kontrol ---

function enqueue(st, name, by) {
  st.queue.push({ name, by });
  if (!st.current) playNext(st);
  else refreshPanel(st.guildId);
}

function togglePause(st) {
  if (st.player.state.status === AudioPlayerStatus.Paused) st.player.unpause();
  else st.player.pause();
  refreshPanel(st.guildId);
}

// Lewati lagu: stop memicu event Idle, lalu lagu berikutnya otomatis diputar.
function skip(st) {
  st.skipped = true;
  st.player.stop(true);
}

function toggleLoop(st) {
  st.loop = !st.loop;
  refreshPanel(st.guildId);
}

// Acak urutan antrean (algoritma Fisher-Yates).
function shuffle(st) {
  for (let i = st.queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [st.queue[i], st.queue[j]] = [st.queue[j], st.queue[i]];
  }
  refreshPanel(st.guildId);
}

// --- Peristiwa suara ---

// Bot (worker) dikeluarkan atau diseret ke channel lain lewat Discord.
function handleBotVoiceUpdate(workerId, newState) {
  const st = states.get(keyOf(newState.guild.id, workerId));
  if (!st) return;
  if (!newState.channelId) return destroy(st);
  if (newState.channelId !== st.channelId) {
    st.channelId = newState.channelId;
    clearTimeout(st.emptyTimer);
    st.emptyTimer = null;
    refreshPanel(st.guildId);
  }
}

// Keluar otomatis kalau voice channel sudah tidak ada pendengar.
function checkEmptyChannels(guild) {
  for (const st of getStates(guild.id)) {
    const channel = guild.channels.cache.get(st.channelId);
    if (!channel) return destroy(st);
    const humans = channel.members.filter((m) => !m.user.bot).size;
    if (humans === 0) {
      if (!st.emptyTimer) st.emptyTimer = setTimeout(() => destroy(st), config.music.emptyLeaveSeconds * 1000);
    } else if (st.emptyTimer) {
      clearTimeout(st.emptyTimer);
      st.emptyTimer = null;
    }
  }
}

module.exports = {
  getStates,
  getStateForChannel,
  pickIdleWorker,
  setPanel,
  refreshPanel,
  connect,
  moveTo,
  enqueue,
  togglePause,
  skip,
  toggleLoop,
  shuffle,
  destroy,
  handleBotVoiceUpdate,
  checkEmptyChannels,
};
