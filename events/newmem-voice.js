const { runNewMem } = require("../utils/newmem-runner");

// Member yang masuk voice: sama seperti saat chat.
module.exports = {
  name: "voiceStateUpdate",
  async execute(oldState, newState) {
    if (newState.channelId) await runNewMem(newState.member);
  },
};
