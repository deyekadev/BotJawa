const fs = require("fs");
const { dataFile } = require("./data-dir");

// Catatan kecil untuk verifikasi: channel panel, pengingat terakhir (ID pesan + tanggal).
// Bentuk: { channelId, reminderMessageId, reminderDate }
const FILE = () => dataFile("verifikasi.json");

function getVerifyState() {
  try {
    return JSON.parse(fs.readFileSync(FILE(), "utf8"));
  } catch {
    return {};
  }
}

function setVerifyState(patch) {
  const next = { ...getVerifyState(), ...patch };
  fs.writeFileSync(FILE(), JSON.stringify(next, null, 2));
  return next;
}

module.exports = { getVerifyState, setVerifyState };
