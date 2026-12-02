const {
  ActionRowBuilder,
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
const { listAllTracks, idOf, trackTitle, MAX_TRACKS } = require("./music-library");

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
  modal: "music:modal",
  pickPrefix: "music:pick:", // diikuti ID pesan panel
  pagePrefix: "music:page:", // diikuti nomor halaman tujuan
  pageInfoPrefix: "music:pageinfo:", // penanda halaman saat ini (tombol nonaktif)
};

const COLORS = { playing: 0x1db954, paused: 0xf5a623, idle: 0x5865f2 };
const BARS = "▂▄▆█▆▄▂▄▆█▆▄▂▄▆█▆▄▂";
const short = (text, max) => (text.length > max ? text.slice(0, max - 1) + "…" : text);

// Halaman yang sedang tampil di sebuah pesan panel (dibaca dari tombol penanda).
// Menelusuri seluruh komponen bersarang (container > baris > tombol).
function pageOf(message) {
  const walk = (list) => {
    for (const c of list || []) {
      if (c.customId?.startsWith(IDS.pageInfoPrefix)) return parseInt(c.customId.slice(IDS.pageInfoPrefix.length), 10) || 0;
      const inner = walk(c.components);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(message?.components) ?? 0;
}

const text = (content) => new TextDisplayBuilder().setContent(content);
const divider = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);

// Satu blok teks untuk satu bot yang aktif. `detail` = jumlah lagu antrean yang ditampilkan.
function describeState(st, detail) {
  const paused = st.player?.state?.status === AudioPlayerStatus.Paused;
  const lines = [`### 🎧 <#${st.channelId}> • ${st.worker?.name || "Bot"}`];

  if (st.current) {
    lines.push(
      `${paused ? "⏸️" : "▶️"} **${short(trackTitle(st.current.name), 70)}**`,
      paused ? "`▁▁▁▁▁▁▁▁▁▁▁▁▁▁`" : `\`${BARS}\``,
      `${st.current.by ? `👤 <@${st.current.by}>` : "📻 Autoplay"}  •  🕒 <t:${Math.floor(st.current.startedAt / 1000)}:R>` +
        (st.loop ? "  •  🔁 Ulang aktif" : "") +
        (st.autoplay ? "  •  📻 Autoplay aktif" : "")
    );
  } else {
    lines.push("⏳ Menunggu lagu berikutnya");
  }

  if (st.queue.length) {
    const list = st.queue
      .slice(0, detail)
      .map((q, i) => `\`${i + 1}.\` ${short(trackTitle(q.name), 45)} • <@${q.by}>`)
      .join("\n");
    const more = st.queue.length > detail ? `\n*…dan ${st.queue.length - detail} lagu lagi*` : "";
    lines.push(`📜 **Antrean (${st.queue.length})**\n${list}${more}`);
  } else if (st.current) {
    lines.push(st.autoplay ? "📜 Antrean kosong • lagu berikutnya dipilih otomatis" : "📜 Antrean kosong");
  }
  return lines.join("\n");
}

// Tampilan panel dari semua pemutar aktif di server (array kosong = tidak ada yang diputar).
// avatarURL = foto bot untuk gambar kecil di pojok kanan atas.
function buildPanel(states, avatarURL, page = 0) {
  // Hanya bot yang sedang memutar lagu yang ditampilkan; bot yang menganggur langsung hilang dari panel
  states = (states || []).filter((st) => st && st.current);
  const all = listAllTracks();
  const pages = Math.max(1, Math.ceil(all.length / MAX_TRACKS));
  page = Math.min(Math.max(0, page), pages - 1);
  const start = page * MAX_TRACKS;
  const tracks = all.slice(start, start + MAX_TRACKS);

  const isPaused = (st) => st.player?.state?.status === AudioPlayerStatus.Paused;
  const anyPlaying = states.some((st) => st.current && !isPaused(st));
  const anyActive = states.length > 0;
  const status = anyActive ? `🎧 ${states.length} bot aktif` : "💤 Santai";

  const container = new ContainerBuilder().setAccentColor(
    anyPlaying ? COLORS.playing : anyActive ? COLORS.paused : COLORS.idle
  );

  // Banner (opsional)
  if (config.music.bannerUrl) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(config.music.bannerUrl))
    );
  }

  // Kepala: judul + status, foto bot di kanan
  const header = text(`# 🎵 Cidro Janji Music\n**${status}**`);
  if (avatarURL) {
    container.addSectionComponents(
      new SectionBuilder().addTextDisplayComponents(header).setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarURL))
    );
  } else {
    container.addTextDisplayComponents(header);
  }
  container.addSeparatorComponents(divider());

  // Isi: tiap bot yang aktif, atau petunjuk
  if (anyActive) {
    const detail = states.length === 1 ? 8 : 3;
    states
      .slice()
      .sort((x, y) => String(x.channelId).localeCompare(String(y.channelId)))
      .slice(0, 5)
      .forEach((st, i) => {
        if (i > 0) container.addSeparatorComponents(divider());
        container.addTextDisplayComponents(text(describeState(st, detail)));
      });
  } else {
    container.addTextDisplayComponents(
      text(
        "**Belum ada lagu yang diputar.**\n" +
          "1️⃣ Masuk ke voice channel\n" +
          "2️⃣ Pilih lagu di menu bawah, atau tekan 🔍 Cari lagu\n" +
          "3️⃣ Atur lewat tombol kontrol (berlaku untuk bot di voice channelmu)"
      )
    );
  }
  container.addSeparatorComponents(divider());

  // Tombol kontrol: berlaku untuk bot yang ada di voice channel pemakai
  const on = anyActive;
  const button = (id, label, emoji, style) =>
    new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style).setDisabled(!on);
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      button(IDS.pause, "Jeda/Lanjut", "⏯️", ButtonStyle.Secondary),
      button(IDS.skip, "Lewati", "⏭️", ButtonStyle.Primary),
      button(IDS.stop, "Berhenti", "⏹️", ButtonStyle.Danger)
    ),
    new ActionRowBuilder().addComponents(
      button(IDS.loop, "Ulang", "🔁", ButtonStyle.Secondary),
      button(IDS.shuffle, "Acak", "🔀", ButtonStyle.Secondary),
      button(IDS.autoplay, "Autoplay", "📻", ButtonStyle.Success)
    )
  );

  // Menu pilih lagu (halaman ini)
  if (tracks.length) {
    container.addActionRowComponents(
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
  } else {
    container.addTextDisplayComponents(text("📂 **Folder musik kosong.** Taruh file audio di folder `music` pada folder bot."));
  }

  // Navigasi halaman + cari
  const nav = [];
  if (pages > 1) {
    nav.push(
      new ButtonBuilder().setCustomId(IDS.pagePrefix + (page - 1)).setEmoji("◀️").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId(IDS.pageInfoPrefix + page).setLabel(`${page + 1}/${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId(IDS.pagePrefix + (page + 1)).setEmoji("▶️").setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
    );
  }
  nav.push(new ButtonBuilder().setCustomId(IDS.move).setLabel("Pindah").setEmoji("📍").setStyle(ButtonStyle.Secondary).setDisabled(!on));
  nav.push(new ButtonBuilder().setCustomId(IDS.search).setLabel("Cari lagu").setEmoji("🔍").setStyle(ButtonStyle.Secondary).setDisabled(!all.length));
  container.addActionRowComponents(new ActionRowBuilder().addComponents(nav));

  container.addTextDisplayComponents(text(`-# 🎼 ${all.length} lagu • Halaman ${page + 1}/${pages}`));

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }, // mention di panel tidak membunyikan notifikasi
  };
}

module.exports = { buildPanel, pageOf, IDS };
