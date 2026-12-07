const fs = require("fs");
const { dataFile } = require("./data-dir");

// Daftar ID pesan yang sudah diproses, supaya pesan yang diedit berkali-kali tidak dihitung dobel.
const FILE = () => dataFile("peringatan-pesan.json");
const MAX = 5000;

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE(), "utf8"));
  } catch {
    return [];
  }
}

function wasProcessed(id) {
  return load().includes(id);
}

function markProcessed(id) {
  const ids = load();
  ids.push(id);
  fs.writeFileSync(FILE(), JSON.stringify(ids.slice(-MAX)));
}

module.exports = { wasProcessed, markProcessed };
