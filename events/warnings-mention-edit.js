const { handleWarningMessage } = require("../utils/warnings-mention-handler");

// Pesan lama di channel peringatan yang diedit lalu ditambah mention bot.
module.exports = {
  name: "messageUpdate",
  async execute(oldMessage, newMessage) {
    try {
      const message = newMessage.partial ? await newMessage.fetch() : newMessage;
      await handleWarningMessage(message);
    } catch (error) {
      console.error("Gagal membaca pesan yang diedit:", error.message);
    }
  },
};
