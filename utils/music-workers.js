// Daftar bot yang bisa memutar musik: bot utama + bot tambahan (TOKEN_MUSIK_2, TOKEN_MUSIK_3, ...).
// Satu bot hanya bisa ada di satu voice channel per server, jadi tiap channel butuh bot sendiri.
const workers = []; // { id, name, client }

function addWorker(worker) {
  if (!workers.some((w) => w.id === worker.id)) workers.push(worker);
}

function getWorkers() {
  return workers;
}

module.exports = { addWorker, getWorkers };
