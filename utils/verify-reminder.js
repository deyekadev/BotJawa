const config = require("../config");
const { getVerifyState, setVerifyState } = require("./verify-state");

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// Tanggal dan jam sekarang di WIB, misalnya { date: "2026-12-14", hour: 19 }
function nowWIB() {
  const d = new Date(Date.now() + WIB_OFFSET_MS);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

// Kirim pengingat kalau hari ini belum dikirim dan sudah lewat jamnya. Pengingat kemarin dihapus dulu.
async function maybeSendReminder(client) {
  const hour = config.verify?.reminderHour;
  if (hour === null || hour === undefined) return;
  const state = getVerifyState();
  if (!state.channelId) return; // panel verifikasi belum pernah dikirim

  const now = nowWIB();
  if (state.reminderDate === now.date || now.hour < hour) return;

  const channel = await client.channels.fetch(state.channelId).catch(() => null);
  if (!channel) return;

  if (state.reminderMessageId) {
    await channel.messages.delete(state.reminderMessageId).catch(() => {}); // sudah terhapus pun tidak apa-apa
  }

  const roleId = config.roles.newMember;
  const message = await channel.send({
    content: config.verify.reminderText.replace("{role}", `<@&${roleId}>`),
    allowedMentions: { roles: [roleId] },
  });
  setVerifyState({ reminderMessageId: message.id, reminderDate: now.date });
  console.log(`[VERIFIKASI] Pengingat harian terkirim (${now.date})`);
}

module.exports = { maybeSendReminder, nowWIB };
