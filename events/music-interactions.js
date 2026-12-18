const {
  ActionRowBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");
const { IDS, buildPanel, buildBrowser } = require("../utils/music-panel");
const {
  getStates,
  getStateForChannel,
  setPanel,
  refreshPanel,
  togglePause,
  skip,
  toggleLoop,
  toggleAutoplay,
  shuffle,
  destroy,
} = require("../utils/music-player");
const { searchTracks, idOf, trackTitle } = require("../utils/music-library");
const { requestTrack, moveBot, EPHEMERAL } = require("../utils/music-actions");
const { isAdmin } = require("../utils/admin");

const AUTOCOMPLETE_COMMANDS = ["putar", "hapus-lagu"];
const CONTROLS = [IDS.pause, IDS.skip, IDS.loop, IDS.shuffle, IDS.autoplay, IDS.stop];
const avatarOf = (interaction) => interaction.client.user.displayAvatarURL();

// Menangani semua interaksi panel musik: menu, tombol, pencarian, dan autocomplete /putar.
module.exports = {
  name: "interactionCreate",
  async execute(interaction) {
    try {
      if (interaction.isAutocomplete() && AUTOCOMPLETE_COMMANDS.includes(interaction.commandName)) {
        // Saran judul /putar untuk semua member; /hapus-lagu hanya untuk admin
        const allowed = interaction.commandName === "putar" || isAdmin(interaction);
        return allowed ? autocomplete(interaction) : interaction.respond([]);
      }
      if (!interaction.inGuild() || !isMusicInteraction(interaction)) return;
      // Panel musik boleh dipakai semua member (yang khusus admin: /musik, /unggah, /hapus-lagu)

      if (interaction.isStringSelectMenu() && interaction.customId === IDS.select) return pickFromPanel(interaction);
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith(IDS.pickPrefix)) return pickFromSearch(interaction);
      if (interaction.isButton() && interaction.customId.startsWith(IDS.pagePrefix)) return changePage(interaction);
      if (interaction.isButton() && interaction.customId === IDS.move) return moveHere(interaction);
      if (interaction.isButton() && interaction.customId === IDS.search) return openSearch(interaction);
      if (interaction.isButton() && interaction.customId === IDS.browse) return openBrowser(interaction);
      if (interaction.isButton() && interaction.customId.startsWith(IDS.browsePagePrefix)) return browsePage(interaction);
      if (interaction.isModalSubmit() && interaction.customId === IDS.modal) return showResults(interaction);
      if (interaction.isButton() && CONTROLS.includes(interaction.customId)) return control(interaction);
    } catch (error) {
      console.error(error);
      const payload = { content: "Ada error pada pemutar musik. Coba lagi.", flags: EPHEMERAL };
      if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
      else if (!interaction.isAutocomplete()) await interaction.reply(payload).catch(() => {});
    }
  },
};

// Apakah interaksi ini milik panel musik (menu, tombol, kotak pencarian)?
function isMusicInteraction(i) {
  const id = i.customId || "";
  if (i.isStringSelectMenu()) return id === IDS.select || id.startsWith(IDS.pickPrefix);
  if (i.isButton()) return id.startsWith(IDS.pagePrefix) || id.startsWith(IDS.browsePagePrefix) || [IDS.move, IDS.search, IDS.browse, ...CONTROLS].includes(id);
  if (i.isModalSubmit()) return id === IDS.modal;
  return false;
}

// Saran lagu saat mengetik /putar
async function autocomplete(interaction) {
  const typed = interaction.options.getFocused();
  const choices = searchTracks(typed).map((f) => ({
    name: trackTitle(f).slice(0, 100),
    value: idOf(f),
  }));
  await interaction.respond(choices);
}

// Lagu dipilih dari menu utama panel
async function pickFromPanel(interaction) {
  await interaction.deferUpdate();
  const result = await requestTrack(interaction, interaction.values[0], interaction.message);
  if (!result.ok) {
    await interaction.followUp({ content: result.message, flags: EPHEMERAL });
    setPanel(interaction.guildId, interaction.message, avatarOf(interaction));
    refreshPanel(interaction.guildId);
  }
}

// Tombol ◀ ▶: pindah halaman daftar lagu
async function changePage(interaction) {
  const page = parseInt(interaction.customId.slice(IDS.pagePrefix.length), 10) || 0;
  await interaction.update(buildPanel(getStates(interaction.guildId), avatarOf(interaction), page));
}

// Tombol 📍 Pindah: pindahkan satu-satunya bot yang aktif ke voice channel pemakai
async function moveHere(interaction) {
  const voiceChannel = interaction.member?.voice?.channel;
  if (!voiceChannel) return interaction.reply({ content: "Masuk ke voice channel dulu ya.", flags: EPHEMERAL });

  const active = getStates(interaction.guildId);
  if (!active.length) return interaction.reply({ content: "Belum ada bot musik yang aktif.", flags: EPHEMERAL });
  if (getStateForChannel(interaction.guildId, voiceChannel.id)) {
    return interaction.reply({ content: "Sudah ada bot musik di voice channelmu.", flags: EPHEMERAL });
  }
  if (active.length > 1) {
    return interaction.reply({
      content: "Ada beberapa bot yang aktif. Pilih lagu dari voice channelmu, nanti bot yang menganggur otomatis bergabung.",
      flags: EPHEMERAL,
    });
  }

  await interaction.deferUpdate();
  setPanel(interaction.guildId, interaction.message, avatarOf(interaction));
  const result = await moveBot(interaction, active[0], voiceChannel);
  if (!result.ok) await interaction.followUp({ content: result.message, flags: EPHEMERAL });
}

// Tombol 🎵 Daftar Lagu: tampilkan daftar lagu yang hanya terlihat oleh penekan
async function openBrowser(interaction) {
  await interaction.reply({ ...buildBrowser(0, interaction.message?.id || "0"), flags: EPHEMERAL });
}

// Tombol ◀ ▶ di daftar lagu
async function browsePage(interaction) {
  const [panelId, page] = interaction.customId.slice(IDS.browsePagePrefix.length).split(":");
  await interaction.update(buildBrowser(parseInt(page, 10) || 0, panelId));
}

// Tombol 🔍 Cari: tampilkan kotak isian
async function openSearch(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(IDS.modal)
    .setTitle("Cari lagu")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("q")
          .setLabel("Judul lagu (atau sebagian katanya)")
          .setStyle(TextInputStyle.Short)
          .setMinLength(1)
          .setMaxLength(50)
          .setRequired(true)
      )
    );
  await interaction.showModal(modal);
}

// Kotak isian dikirim: tampilkan hasil pencarian (hanya terlihat oleh pencari)
async function showResults(interaction) {
  const query = interaction.fields.getTextInputValue("q");
  const found = searchTracks(query);
  if (!found.length) {
    return interaction.reply({ content: `Tidak ada lagu yang cocok dengan **${query.slice(0, 50)}**.`, flags: EPHEMERAL });
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(IDS.pickPrefix + (interaction.message?.id || "0"))
    .setPlaceholder("Pilih lagu dari hasil pencarian")
    .addOptions(found.map((f) => ({ label: trackTitle(f).slice(0, 100), value: idOf(f), emoji: "🎵" })));

  await interaction.reply({
    content: `🔍 Hasil untuk **${query.slice(0, 50)}** (${found.length} lagu):`,
    components: [new ActionRowBuilder().addComponents(menu)],
    flags: EPHEMERAL,
  });
}

// Lagu dipilih dari hasil pencarian
async function pickFromSearch(interaction) {
  const panelId = interaction.customId.slice(IDS.pickPrefix.length);
  const panel = panelId !== "0" ? await interaction.channel?.messages.fetch(panelId).catch(() => null) : null;

  const result = await requestTrack(interaction, interaction.values[0], panel);
  await interaction.update({
    content: result.ok ? `✅ Ditambahkan: **${result.title}**` : `⚠️ ${result.message}`,
    components: [],
  });
}

// Tombol kontrol (jeda, lewati, ulang, acak, berhenti): berlaku untuk bot di voice channel pemakai
async function control(interaction) {
  const voiceChannel = interaction.member?.voice?.channel;
  if (!voiceChannel) return interaction.reply({ content: "Masuk ke voice channel dulu ya.", flags: EPHEMERAL });

  const st = getStateForChannel(interaction.guildId, voiceChannel.id);
  if (!st) {
    return interaction.reply({
      content: "Tidak ada bot musik di voice channelmu. Pilih lagu dulu, nanti bot akan bergabung.",
      flags: EPHEMERAL,
    });
  }

  await interaction.deferUpdate();
  setPanel(interaction.guildId, interaction.message, avatarOf(interaction));

  if (interaction.customId === IDS.pause) togglePause(st);
  else if (interaction.customId === IDS.skip) skip(st);
  else if (interaction.customId === IDS.loop) toggleLoop(st);
  else if (interaction.customId === IDS.shuffle) shuffle(st);
  else if (interaction.customId === IDS.autoplay) toggleAutoplay(st);
  else destroy(st);
}
