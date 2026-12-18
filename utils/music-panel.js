const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require("discord.js");
const { AudioPlayerStatus } = require("@discordjs/voice");
const config = require("../config");
const path = require("path");
const { listAllTracks, idOf, trackTitle, MAX_TRACKS } = require("./music-library");
const { peekMeta, formatDuration } = require("./music-meta");

const IDS = {
  select: "music:select",
  pause: "music:pause",
  skip: "music:skip",
  loop: "music:loop",
  shuffle: "music:shuffle",
  autoplay: "music:autoplay",
  stop: "music:stop",
  search: "music:search",
  move: "music:move",
  browse: "music:browse", // buka daftar lagu (hanya terlihat oleh penekan)
  browsePagePrefix: "music:bpage:", // diikuti "<idPanel>:<halaman>"
  modal: "music:modal",
  pickPrefix: "music:pick:", // diikuti ID pesan panel
  pagePrefix: "music:page:", // diikuti nomor halaman tujuan
  pageInfoPrefix: "music:pageinfo:", // penanda halaman saat ini (tombol nonaktif)
};

const COLORS = { playing: 0x1db954, paused: 0xf5a623, idle: 0x5865f2 };
const short = (text, max) => (text.length > max ? text.slice(0, max - 1) + "…" : text);

// Halaman yang sedang tampil di sebuah pesan panel, dibaca dari tombol ◀ (yang menunjuk halaman sebelumnya).
// Menelusuri seluruh komponen bersarang.
function pageOf(message) {
  const walk = (list) => {
    for (const c of list || []) {
      const id = c.customId || "";
      if (id.startsWith(IDS.pageInfoPrefix)) return parseInt(id.slice(IDS.pageInfoPrefix.length), 10) || 0;
      if (id.startsWith(IDS.pagePrefix) && c.emoji?.name === "◀️") return (parseInt(id.slice(IDS.pagePrefix.length), 10) || 0) + 1;
      const inner = walk(c.components);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(message?.components) ?? 0;
}

const text = (content) => new TextDisplayBuilder().setContent(content);
const divider = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);

const MAX_CARDS = 3; // kartu "Sedang Diputar" yang ditampilkan penuh (batas komponen Discord)
const isPaused = (st) => st.player?.state?.status === AudioPlayerStatus.Paused;

// Kartu "Sedang Diputar" untuk satu bot. `files` diisi gambar cover yang perlu diunggah bersama pesan.
function nowPlayingCard(st, index, files, fallbackImage) {
  const paused = isPaused(st);
  const meta = peekMeta(st.current.name) || {};
  const title = short(meta.title || trackTitle(st.current.name), 80);
  const duration = formatDuration(meta.duration);
  const botName = st.worker?.name || "Bot";

  const info = [
    `### ${paused ? "⏸️ Dijeda" : "🎵 Sedang Diputar"}`,
    `**${title}**`,
    [meta.artist ? `👤 ${short(meta.artist, 40)}` : null, duration ? `⏱️ \`${duration}\`` : null].filter(Boolean).join("  •  "),
    `🙋 ${st.current.by ? `Diminta oleh <@${st.current.by}>` : "Dipilih 📻 Autoplay"}`,
    `🎧 <#${st.channelId}> • ${botName}`,
  ].filter(Boolean);

  // Gambar kanan: cover lagu kalau ada, kalau tidak foto bot
  let image = st.worker?.client?.user?.displayAvatarURL?.() || fallbackImage;
  if (meta.cover) {
    const name = `cover${index}${path.extname(meta.cover)}`;
    files.push(new AttachmentBuilder(meta.cover, { name }));
    image = `attachment://${name}`;
  }

  const section = new SectionBuilder().addTextDisplayComponents(text(info.join("\n")));
  if (image) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(image));

  const next = st.queue[0] ? `  •  ⏭️ Berikutnya: ${short(trackTitle(st.queue[0].name), 30)}` : "";
  const footer =
    `-# 🎶 ${st.queue.length} lagu di antrean  •  📻 Autoplay: ${st.autoplay ? "On" : "Off"}  •  🔁 Ulang: ${st.loop ? "On" : "Off"}` + next;

  return new ContainerBuilder()
    .setAccentColor(paused ? COLORS.paused : COLORS.playing)
    .addSectionComponents(section)
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(footer));
}

// Kartu saat tidak ada lagu yang diputar.
function idleCard(avatarURL, total) {
  const section = new SectionBuilder().addTextDisplayComponents(
    text(
      "### 💤 Tidak ada lagu yang diputar\n" +
        "**Cidro Janji Music**\n" +
        "1️⃣ Masuk ke voice channel\n" +
        "2️⃣ Pilih lagu di menu bawah, atau tekan 🔍 **Cari**\n" +
        "3️⃣ Atur lewat tombol (berlaku untuk bot di voice kamu)"
    )
  );
  if (avatarURL) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarURL));
  const card = new ContainerBuilder().setAccentColor(COLORS.idle);
  if (config.music.bannerUrl) {
    card.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(config.music.bannerUrl)));
  }
  return card
    .addSectionComponents(section)
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(`-# 🎼 ${total} lagu tersedia`));
}

// Isi daftar lagu (pesan yang hanya terlihat oleh penekan tombol 🎵 Daftar Lagu).
function buildBrowser(page, panelId) {
  const all = listAllTracks();
  const pages = Math.max(1, Math.ceil(all.length / MAX_TRACKS));
  page = Math.min(Math.max(0, page), pages - 1);
  const start = page * MAX_TRACKS;
  const tracks = all.slice(start, start + MAX_TRACKS);
  if (!tracks.length) return { content: "📂 Belum ada lagu.", components: [] };

  const components = [
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(IDS.pickPrefix + panelId)
        .setPlaceholder(`🎵 Pilih lagu (halaman ${page + 1}/${pages})`)
        .addOptions(
          tracks.map((f, i) => ({
            label: short(`${start + i + 1}. ${trackTitle(f)}`, 100),
            value: idOf(f),
            emoji: "🎵",
          }))
        )
    ),
  ];
  if (pages > 1) {
    const go = (target, emoji) =>
      new ButtonBuilder()
        .setCustomId(`${IDS.browsePagePrefix}${panelId}:${target}`)
        .setEmoji(emoji)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(target < 0 || target >= pages);
    components.push(new ActionRowBuilder().addComponents(go(page - 1, "◀️"), go(page + 1, "▶️")));
  }
  return { content: `🎼 **Daftar lagu** • halaman ${page + 1}/${pages} • ${all.length} lagu`, components };
}

// Tampilan panel dari semua pemutar aktif di server (array kosong = tidak ada yang diputar).
// avatarURL = foto bot (dipakai kalau lagu tidak punya cover).
function buildPanel(states, avatarURL, page = 0) {
  // Hanya bot yang sedang memutar lagu yang ditampilkan; bot yang menganggur langsung hilang dari panel
  states = (states || [])
    .filter((st) => st && st.current)
    .sort((x, y) => String(x.channelId).localeCompare(String(y.channelId)));
  const all = listAllTracks();
  const pages = Math.max(1, Math.ceil(all.length / MAX_TRACKS));
  page = Math.min(Math.max(0, page), pages - 1);
  const start = page * MAX_TRACKS;
  const tracks = all.slice(start, start + MAX_TRACKS);
  const on = states.length > 0;

  // Kartu-kartu
  const files = [];
  const components = on
    ? states.slice(0, MAX_CARDS).map((st, i) => nowPlayingCard(st, i, files, avatarURL))
    : [idleCard(avatarURL, all.length)];
  if (states.length > MAX_CARDS) {
    const rest = states.slice(MAX_CARDS).map((st) => `🎧 <#${st.channelId}>: ${short(trackTitle(st.current.name), 40)}`);
    components.push(new ContainerBuilder().addTextDisplayComponents(text(`-# Bot lain yang aktif:\n${rest.join("\n")}`)));
  }

  // Tombol kontrol (di luar kartu): berlaku untuk bot yang ada di voice channel pemakai
  const button = (id, label, emoji, style, disabled = !on) =>
    new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style).setDisabled(disabled);
  components.push(
    new ActionRowBuilder().addComponents(
      button(IDS.pause, "Jeda", "⏯️", ButtonStyle.Secondary),
      button(IDS.skip, "Lewati", "⏭️", ButtonStyle.Secondary),
      button(IDS.stop, "Berhenti", "⏹️", ButtonStyle.Secondary),
      button(IDS.loop, "Ulang", "🔁", ButtonStyle.Secondary),
      button(IDS.autoplay, "Autoplay", "📻", ButtonStyle.Secondary)
    )
  );

  // Menu pilih lagu (halaman ini)
  if (tracks.length) {
    components.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(IDS.select)
          .setPlaceholder(`🎵 Pilih lagu (halaman ${page + 1}/${pages})`)
          .addOptions(
            tracks.map((f, i) => ({
              label: short(`${start + i + 1}. ${trackTitle(f)}`, 100),
              description: f.split(".").pop().toUpperCase(),
              value: idOf(f),
              emoji: "🎵",
            }))
          )
      )
    );
  }

  // Navigasi halaman + cari + acak + pindah
  const nav = [];
  if (pages > 1) {
    nav.push(
      new ButtonBuilder().setCustomId(IDS.pagePrefix + (page - 1)).setEmoji("◀️").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId(IDS.pagePrefix + (page + 1)).setEmoji("▶️").setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
    );
  }
  nav.push(
    button(IDS.search, "Cari", "🔍", ButtonStyle.Primary, !all.length),
    button(IDS.shuffle, "Acak", "🔀", ButtonStyle.Secondary),
    button(IDS.move, "Pindah", "📍", ButtonStyle.Secondary)
  );
  components.push(new ActionRowBuilder().addComponents(nav));

  return {
    components,
    files,
    attachments: [], // ganti cover lama dengan yang baru setiap panel diperbarui
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }, // mention di panel tidak membunyikan notifikasi
  };
}

module.exports = { buildPanel, buildBrowser, pageOf, IDS };
