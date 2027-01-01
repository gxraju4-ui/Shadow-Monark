import { Module } from '../lib/plugins.js';

Module({
  command: "pair",
  package: "main",
  description: "Instruct user to pair via Telegram Bot with fixed image",
})(async (message, match) => {
  try {
    const _cmd_st = `*ʜᴇʏ* 

*ᴘᴀɪʀ ʏᴏᴜʀ ɴᴜᴍʙᴇʀ ᴠɪᴀ ᴛᴇʟᴇɢʀᴀᴍ ʙᴏᴛ.* 

*ʙᴏᴛ ʟɪɴᴋ - https://t.me/roxcybaby*

*Owner - https://t.me/@Roxcyar*`.trim();

    const opts = {
      image: { url: "https://rabbitapi.zone.id/8nMw6.jpg" },
      caption: _cmd_st,
      mimetype: "image/jpeg",
      contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
          newsletterJid: "120363412416148964@newsletter",
          newsletterName: "●⃝𝐒𝐭𝐀𝐭𝘂𝗦 𝙕☯︎𝗻𝗘",
          serverMessageId: 6,
        },
      },
    };

    await message.conn.sendMessage(message.from, opts);
  } catch (err) {
    console.error("❌ Pair command error:", err);
    await message.conn.sendMessage(message.from, {
      text: `❌ Error: ${err?.message || err}`,
    });
  }
});
