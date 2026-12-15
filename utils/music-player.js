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
const { trackPath, listAllTracks } = require("./music-library");
const { buildPanel, pageOf } = require("./music-panel");
const { getWorkers } = require("./music-workers");
const { loadMeta, peekMeta } = require("./music-meta");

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

// Baca info lagu (cover, durasi, artis) di belakang layar, lalu perbarui panel kalau sudah siap.
function withMeta(st, name) {
  if (peekMeta(name)) return;
  loadMeta(name)
    .then(() => {
      if (st.current?.name === name) refreshPanel(st.guildId);
    })
    .catch(() => {});
}

// Catat lagu yang baru diputar supaya autoplay tidak cepat mengulangnya.
function remember(st, name) {
  st.recent.push(name);
  if (st.recent.length > 20) st.recent.shift();
}

// Pilih lagu acak untuk autoplay, hindari lagu yang baru diputar kalau masih ada pilihan lain.
function pickAutoplay(st) {
  const all = listAllTracks();
  if (!all.length) return null;
  const keep = Math.min(st.recent.length, Math.floor(all.length / 2));
  const avoid = new Set(st.recent.slice(st.recent.length - keep));
  const pool = all.filter((name) => !avoid.has(name));
  const name = (pool.length ? pool : all)[Math.floor(Math.random() * (pool.length || all.length))];
  remember(st, name);
  return name;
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
    remember(st, item.name);
    withMeta(st, item.name);
    st.player.play(createAudioResource(file));
    refreshPanel(st.guildId);
    return;
  }

  // Autoplay: antrean habis, putar lagu acak yang belum lama diputar
  const auto = st.autoplay && pickAutoplay(st);
  if (auto) {
    st.current = { name: auto, by: null, startedAt: Date.now() };
    withMeta(st, auto);
    st.player.play(createAudioResource(trackPath(auto)));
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
    autoplay: false,
    recent: [],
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

// Nyalakan/matikan autoplay. Kalau bot sedang diam, langsung mulai memutar.
function toggleAutoplay(st) {
  st.autoplay = !st.autoplay;
  if (st.autoplay && !st.current) playNext(st);
  else refreshPanel(st.guildId);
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
  toggleAutoplay,
  shuffle,
  destroy,
  handleBotVoiceUpdate,
  checkEmptyChannels,
};
