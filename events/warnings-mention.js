const { handleWarningMessage } = require("../utils/warnings-mention-handler");

// Pesan baru di channel peringatan yang me-mention bot.
module.exports = {
  name: "messageCreate",
  async execute(message) {
    await handleWarningMessage(message);
  },
};
