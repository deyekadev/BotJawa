const { handleBotVoiceUpdate, checkEmptyChannels } = require("../utils/music-player");

// Memantau voice: bot utama diseret/dikeluarkan, dan channel yang jadi kosong (bot keluar otomatis).
module.exports = {
  name: "voiceStateUpdate",
  async execute(oldState, newState) {
    if (newState.id === newState.client.user.id) handleBotVoiceUpdate("main", newState);
    checkEmptyChannels(newState.guild);
  },
};
