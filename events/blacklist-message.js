const { checkMember } = require("../utils/blacklist-role");

// Member blacklist yang mengirim pesan langsung diberi role lagi (tidak perlu menunggu pengecekan berkala).
module.exports = {
  name: "messageCreate",
  async execute(message) {
    if (message.guild && !message.author.bot) await checkMember(message.member);
  },
};
