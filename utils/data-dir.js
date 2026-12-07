const fs = require("fs");
const path = require("path");

// Folder data permanen. Di Railway isi variabel DATA_DIR dengan lokasi di Volume (misalnya /data/bot);
// kalau kosong dipakai folder `data` di dalam folder bot.
function dataFile(name) {
  const dir = process.env.DATA_DIR || path.join(__dirname, "..", "data");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

module.exports = { dataFile };
