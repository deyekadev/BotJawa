// Teks balasan untuk /peringatan.

function header(record, user) {
  const display = user?.displayName && user.displayName !== record.name ? ` (${user.displayName})` : "";
  const link = record.id ? ` • [Profil](<https://www.roblox.com/users/${record.id}/profile>)` : "";
  return `👤 **${record.name}**${display}${link}`;
}

function history(record, max = 10) {
  const list = record.entries.slice(-max);
  const start = record.entries.length - list.length;
  const lines = list.map((e, i) => {
    const when = `<t:${Math.floor(e.at / 1000)}:d>`;
    return `\`${start + i + 1}.\` ${when} oleh <@${e.by}>${e.reason ? ` — ${e.reason}` : ""}`;
  });
  if (start > 0) lines.unshift(`*…${start} peringatan lebih lama tidak ditampilkan*`);
  return lines.join("\n");
}

// Balasan setelah peringatan baru dicatat.
function addedMessage(record, user) {
  const n = record.entries.length;
  const top =
    n === 1
      ? "✅ Peringatan **pertama** dicatat."
      : `🚨 **Sudah pernah diperingatkan ${n - 1} kali!** Ini peringatan ke-**${n}**.`;
  return `${top}\n${header(record, user)}\n\n${history(record)}`;
}

// Balasan untuk /peringatan cek.
function checkMessage(record, user, name) {
  if (!record || !record.entries.length) return `✅ **${user?.name || name}** belum pernah diperingatkan.`;
  return `⚠️ Sudah diperingatkan **${record.entries.length} kali**.\n${header(record, user)}\n\n${history(record)}`;
}

module.exports = { addedMessage, checkMessage };
