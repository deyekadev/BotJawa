const { checkMember } = require("../utils/blacklist-role");

// Member blacklist yang masuk voice langsung diberi role lagi.
module.exports = {
  name: "voiceStateUpdate",
  async execute(oldState, newState) {
    if (newState.channelId && !newState.member?.user.bot) await checkMember(newState.member);
  },
};
