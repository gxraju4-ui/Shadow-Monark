import os from "os";
import { Module } from "../lib/plugins.js";

const menuText = `╭━〔🌷𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ🌷━╮
╭━━〔 🏓 𝐌ᴀɪɴ 𝐌ᴇɴᴜ 〕━━╮
┃ 🏓 .ping
┃ 💚 .alive
┃ ⏱️ .uptime
┃ 📋 .menu
┃ 👑 .owner
┃ 🆔 .groupid
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 👑 𝐎ᴡɴᴇʀ 𝐌ᴇɴᴜ 〕━━╮
┃ ⚙️ .setprefix
┃ 🔗 .pair <number>
┃ 🌐 .public
┃ 🔥 .mention
┃ 💖 .mention status
┃ 🌷 .mention on
┃ 🥺 .mention off
┃ 🔒 .private
┃ 🚫 .block
┃ ✅ .unblock
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎵 𝐌ᴜsɪᴄ 𝐏ʟᴀʏᴇʀ 〕━━╮
┃ 🎶 .play
┃ 🎧 .song
┃ 🎶 .play2
┃ 🎧 .song2
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎬 𝐌ᴇᴅɪᴀ 𝐃ᴏᴡɴʟᴏᴀᴅ 〕━━╮
┃ 🎥 .video <name>
┃ 📹 .ytmp4 <url>
┃ 🎵 .ytmp3 <url>
┃ 📝 .lyrics <song>
┃ 🎧 .spotify <song/link>
┃ 📸 .instagram <url>
┃ 🎶 .tiktok <url>
┃ 📘 .facebook <url>
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 📊 𝐒ᴛᴀᴛᴜs 𝐌ᴇɴᴜ 〕━━╮
┃ 🤡 .gstatus
┃ 🤭 .allgroupstatus
┃ 📊 .gstatus2
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 👥 𝐆ʀᴏᴜᴘ 𝐌ᴀɴᴀɢᴇᴍᴇɴᴛ 〕━━╮
┃ ⚡ .kickall
┃ 📢 .tagall
┃ 👮 .admins
┃ 👢 .kick
┃ ➕ .add
┃ 📊 .gstatus
┃ ⬆️ .promote
┃ ⬇️ .demote
┃ 🔓 .open
┃ 🔒 .close
┃ 🔐 .lock
┃ 🔓 .unlock
┃ 🖼️ .setgpp
┃ ✏️ .subject
┃ 📝 .desc
┃ ℹ️ .groupinfo
┃ 🔗 .invite
┃ ♻️ .revoke
┃ 📩 .requests
┃ ✅ .approve
┃ ❌ .reject
┃ 🚪 .leave
┃ 📢 .everyone
┃ 👮 .tagadmins
┃ 🏷️ .totag
┃ 🖼️ .groupdp
┃ 🛡️ .antigm
┃ 🚫 .antisticker
┃ 🔗 .antilink
┃ 👋 .welcome
┃ 🏃 .goodbye
┃ ⚠️ .warn
┃ 🗑️ .delete
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🤖 𝐀ᴜᴛᴏᴍᴀᴛɪᴏɴ 〕━━╮
┃ ⌨️ .autotyping
┃ ❤️ .autoreact
┃ 👀 .autoread
┃ 📖 .autostoryview
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🛠️ 𝐔ᴛɪʟɪᴛʏ 𝐓ᴏᴏʟs 〕━━╮
┃ 👁️ .vv
┃ 🔗 .url
┃ 🤭 .dp
┃ ✌️ .boydp
┃ 🆔 .jid
┃ 👤 .userinfo
┃ 🖼️ .getpp
┃ 📝 .getbio
┃ 🤖 .bot
┃ 🔗 .botlink
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🌍 𝐏ɪᴇs 𝐆ɪʀʟs 〕━━╮
┃ 🇮🇳 .pies india
┃ 🇲🇾 .pies malaysia
┃ 🇹🇭 .pies thailand
┃ 🇨🇳 .pies china
┃ 🇮🇩 .pies indonesia
┃ 🇯🇵 .pies japan
┃ 🇰🇷 .pies korea
┃ 🇻🇳 .pies vietnam
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 💗 𝐀𝐈 𝐓ᴏᴏʟs 〕━━╮
┃ 💗 .gemini <question>
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🌸 𝐀ɴɪᴍᴇ 𝐒ᴛɪᴄᴋᴇʀ 〕━━╮
┃ 🌸 .anime nom
┃ 🥊 .anime poke
┃ 😭 .anime cry
┃ 💋 .anime kiss
┃ 😌 .anime hug
┃ 🥰 .anime pat
┃ 😉 .anime wink
┃ 🤦 .anime face-palm
┃ 💬 .anime quote
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎮 𝐅ᴜɴ & 𝐆ᴀᴍᴇs 〕━━╮
┃ 💕 .ship
┃ 💖 .love
┃ ❓ .truth
┃ 🔥 .dare
┃ 🎱 .8ball
┃ 😂 .joke
┃ 🖼️ .meme
┃ 🧠 .quiz
┃ 🎲 .dice
┃ ✊ .rps
┃ 🔮 .guess
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🧠 𝐀𝐈 𝐈ᴍᴀɢᴇ & 𝐄ғғᴇᴄᴛs 〕━━╮
┃ 🤖 .ai <question>
┃ 🎨 .imagine <prompt>
┃ 🎬 .sora <prompt>
┃ 💬 .chatbot <text>
┃ 🔊 .tts <text>
┃ 🌸 .anime <type>
┃ 👤 .character @user
┃ ✨ .remini
┃ 🪄 .removebg
┃ 🖼️ .simage
┃ 🌐 .ss <url>
┃ 🎞️ .gif <search>
┃ 😂 .meme
┃ 💀 .wasted @user
┃ 🥧 .pies <country>
┃ 🎭 .attp <text>
┃ 😎 .emojimix 😎+🥰
┃ 🌫️ .blur
┃ 🪙 .metallic <text>
┃ ❄️ .ice <text>
┃ 💡 .neon <text>
┃ 💻 .matrix <text>
┃ 👾 .glitch <text>
┃ 🔥 .fire <text>
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🌌 𝐖ᴀʟʟᴘᴀᴘᴇʀ & 𝐈ᴍᴀɢᴇ 〕━━╮
┃ 🌌 .4kwallpaper <name>
┃ 🌿 .wallpaper <name>
┃ 📸 .imgsearch <name>
┃ ⛩️ .animewallpaper
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🌸 𝐀ɴɪᴍᴇ 𝐙ᴏᴏɴᴇ 〕━━╮
┃ 🌷 .waifu
┃ 🐱 .neko
┃ 🔥 .megumin
┃ 🖼️ .konachan
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 ✨ 𝐓ᴇxᴛ 𝐌ᴀᴋᴇʀ 〕━━╮
┃ 💡 .neon
┃ 💻 .matrix
┃ 👾 .glitch
┃ 🕶️ .hacker
┃ 🔥 .fire
┃ ❄️ .ice
┃ 💜 .purple
┃ ⚡ .thunder
┃ 💖 .blackpink
┃ 🪙 .metallic
┃ 😈 .devil
┃ 🏟️ .arena
┃ 💫 .light
┃ ❄️ .snow
┃ 🏜️ .sand
┃ 🍃 .leaves
┃ 🌟 .impressive
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 💗 𝐀𝐈 𝐓ᴏᴏʟs 〕━━╮
┃ 💗 .gemini <question>
┃ 🧠 .ai
┃ 🖼️ .gptimage
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎮 𝐅ᴜɴ & 𝐆ᴀᴍᴇs 〕━━╮
┃ 💘 .ship
┃ 💖 .love
┃ ❓ .truth
┃ 🔥 .dare
┃ 🎱 .8ball
┃ 😂 .joke
┃ 🖼️ .meme
┃ 🧠 .quiz
┃ 🎲 .dice
┃ ✊ .rps
┃ 🔮 .guess
┃ 🔎 .memesearch
┃ 😘 .flirt
┃ 🥰 .complimentry
┃ 😈 .insult
┃ 💘 .gayrate
┃ ❤️‍🔥 .hacklove
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🧮 𝐔ᴛɪʟɪᴛʏ 〕━━╮
┃ 🧮 .calc
┃ 🌐 .translate
╰━━━━━━━━━━━━━━━━━━━━━━╯

✨ 𝐓ʜᴀɴᴋ 𝐘ᴏᴜ ғᴏʀ 𝐔sɪɴɢ ✨
乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ 𝓑𝐎т
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

Module({ command: "menu", package: "general", description: "Show SUN XMD command menu" })(async (message) => {
  try {
    await message.react("🧾");
    await message.conn.sendMessage(message.from, { text: menuText });
  } catch (err) {
    console.error("Menu error:", err);
    await message.conn.sendMessage(message.from, { text: `Menu error: ${err?.message || err}` });
  }
});
