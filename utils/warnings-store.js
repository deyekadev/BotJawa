const fs = require("fs");
const { dataFile } = require("./data-dir");

// Catatan peringatan per akun Roblox, disimpan di file JSON.
// Bentuk: { "<kunci>": { id, name, entries: [{ reason, by, at }] } }
// Kunci = ID akun Roblox (tetap sama walau orangnya ganti username), atau "name:<username>" kalau ID tidak diketahui.
const FILE = () => dataFile("peringatan.json");

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE(), "utf8"));
  } catch {
    return {};
  }
}

function save(data) {
  const file = FILE();
  fs.writeFileSync(file + ".tmp", JSON.stringify(data, null, 2));
  fs.renameSync(file + ".tmp", file); // tulis ke file sementara dulu supaya tidak rusak kalau bot mati di tengah jalan
}

const keyOf = (user) => (user.id ? user.id : `name:${user.name.toLowerCase()}`);

// Cari catatan berdasarkan akun (ID, atau username kalau ID tidak ada).
function findRecord(data, user) {
  if (data[keyOf(user)]) return data[keyOf(user)];
  return Object.values(data).find((r) => r.name.toLowerCase() === user.name.toLowerCase()) || null;
}

function getRecord(user) {
  return findRecord(load(), user);
}

function addWarning(user, entry) {
  const data = load();
  let record = findRecord(data, user);
  if (!record) {
    record = { id: user.id || null, name: user.name, entries: [] };
    data[keyOf(user)] = record;
  }
  record.name = user.name; // simpan username terbaru
  record.entries.push(entry);
  save(data);
  return record;
}

// Hapus peringatan terakhir (atau semua). Return catatan yang tersisa, atau null kalau tidak ada.
function removeWarnings(user, all) {
  const data = load();
  const record = findRecord(data, user);
  if (!record) return null;
  if (all) record.entries = [];
  else record.entries.pop();
  for (const [key, value] of Object.entries(data)) if (value === record && !record.entries.length) delete data[key];
  save(data);
  return record;
}

module.exports = { getRecord, addWarning, removeWarnings };
