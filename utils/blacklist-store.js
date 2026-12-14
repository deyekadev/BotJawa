const fs = require("fs");
const { dataFile } = require("./data-dir");

// Daftar ID Discord yang di-blacklist. Bentuk: { "<idDiscord>": { reason, by, at, tag } }
const FILE = () => dataFile("blacklist.json");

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
  fs.renameSync(file + ".tmp", file);
}

// Simpan cepat di memori supaya pengecekan tiap pesan/voice tidak membaca file terus
let cache = null;
const all = () => (cache ??= load());

function isBlacklisted(id) {
  return Boolean(all()[id]);
}

function listBlacklist() {
  return Object.entries(all()).map(([id, info]) => ({ id, ...info }));
}

// Return false kalau ID itu sudah ada di daftar
function addBlacklist(id, info) {
  const data = all();
  if (data[id]) return false;
  data[id] = info;
  save(data);
  return true;
}

function removeBlacklist(id) {
  const data = all();
  if (!data[id]) return false;
  delete data[id];
  save(data);
  return true;
}

module.exports = { isBlacklisted, listBlacklist, addBlacklist, removeBlacklist };
