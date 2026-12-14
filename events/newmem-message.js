const { Events } = require("discord.js");
const { runNewMem } = require("../utils/newmem-runner");

// Member yang chat: pindahkan dari New Mem ke Sobat Cidro (member lama) atau bersihkan role dobel.
module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot || !message.guild) return;
    await runNewMem(message.member);
  },
};
