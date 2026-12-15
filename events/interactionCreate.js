const { MessageFlags } = require("discord.js");
const { requireAdmin } = require("../utils/admin");

// Command yang boleh dipakai semua member. Selain ini khusus admin.
const PUBLIC_COMMANDS = ["putar"];

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            // Command khusus admin (kecuali yang ada di PUBLIC_COMMANDS). Member biasa mendapat balasan penolakan.
            if (!PUBLIC_COMMANDS.includes(interaction.commandName) && !(await requireAdmin(interaction))) return;
            await command.execute(interaction);
        } catch (error) {
            console.error(error);

            const payload = {
                content: 'Ada error saat menjalankan command!',
                flags: MessageFlags.Ephemeral,
            };

            // Kalau sudah dibalas / ditunda, pakai followUp supaya tidak error dua kali.
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp(payload).catch(() => {});
            } else {
                await interaction.reply(payload).catch(() => {});
            }
        }
    },
};
