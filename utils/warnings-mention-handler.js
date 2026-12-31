const config = require("../config");
const { warn, check, remove } = require("./warnings-actions");
const { importWarnings } = require("./warnings-import");
const { wasProcessed, markProcessed } = require("./warnings-processed");

// Proses pesan di channel peringatan yang me-mention bot (pesan baru atau pesan lama yang diedit):
//   @Bot BudiGamer spam di chat   -> catat peringatan (kata pertama = username, sisanya = alasan)
//                                    peringatan pertama cukup diberi reaksi ✅, mulai ke-2 bot membalas
//   @Bot cek BudiGamer            -> lihat jumlah peringatan
//   @Bot hapus BudiGamer          -> hapus peringatan terakhir
//   @Bot impor                    -> catat banyak sekaligus (satu username per baris, atau lampiran .txt)
// Pesan yang me-mention bot tetap bisa dibaca walau Message Content dimatikan.
const PREFIX = /^[:;.,!/#-]*(?:peringatan|peringatkan|warn|warning|ingat|drama)[:;.,!]*$|^[:;.,!/#-]+$/i;

async function handleWarningMessage(message) {
  const channelId = config.warnings?.channelId;
  if (!channelId || message.channelId !== channelId || message.author?.bot || !message.guild) return;

  const me = message.client.user.id;
  const myRole = message.guild.members.me?.roles.botRole?.id;
  const mentionPattern = new RegExp(`<@!?${me}>${myRole ? `|<@&${myRole}>` : ""}`, "g");
  if (!mentionPattern.test(message.content || "")) return;

  // Setiap pesan hanya diproses sekali (edit ulang tidak dihitung lagi)
  if (wasProcessed(message.id)) return;

  const isAdmin = message.member?.roles.cache.some((r) => config.roles.admin.includes(r.id));
  if (!isAdmin) return message.reply("⛔ Hanya admin yang bisa mencatat peringatan.").catch(() => {});

  // Kata awalan seperti ":peringatan", "peringatan", "!warn" dilewati; yang dipakai kata setelahnya
  const words = message.content.replace(mentionPattern, " ").trim().split(/\s+/).filter(Boolean);
  while (words.length && PREFIX.test(words[0])) words.shift();
  const first = (words[0] || "").toLowerCase();
  const reply = (content) => message.reply({ content, allowedMentions: { parse: [], repliedUser: false } });

  try {
    if (first === "impor") {
      const body = message.content.replace(mentionPattern, " ").replace(/^\s*impor/i, "");
      const file = message.attachments.find((a) => (a.name || "").toLowerCase().endsWith(".txt"));
      const fileText = file ? await (await fetch(file.url)).text() : "";
      markProcessed(message.id);
      await message.react("⏳").catch(() => {});
      return reply(await importWarnings(`${body}\n${fileText}`, message.author.id));
    }
    if (!words.length) return reply("Tulis username Roblox-nya. Contoh: `@bot BudiGamer spam di chat`");
    if (first === "cek" && words[1]) {
      markProcessed(message.id);
      return reply(await check(words[1]));
    }
    if (first === "hapus" && words[1]) {
      markProcessed(message.id);
      return reply(await remove(words[1], (words[2] || "").toLowerCase() === "semua"));
    }

    // Tanggal peringatan = tanggal pesan ditulis (berguna untuk pesan lama yang diedit)
    const result = await warn(words[0], words.slice(1).join(" ").slice(0, 200), message.author.id, message.createdTimestamp);
    if (result.count === 0) return reply(result.content + "\n-# Edit pesannya untuk membetulkan, nanti bot membaca ulang.");
    markProcessed(message.id); // username salah tidak ditandai, jadi pesannya bisa diedit lalu dibaca ulang
    if (result.count === 1) return message.react("✅").catch(() => {});
    return reply(result.content);
  } catch (error) {
    console.error(error);
    return reply("Ada error saat mencatat peringatan. Coba lagi.").catch(() => {});
  }
}

module.exports = { handleWarningMessage };
