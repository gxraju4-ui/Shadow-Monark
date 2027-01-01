import axios from "axios";
import { Module } from "../lib/plugins.js";

Module({
  command: "pint",
  package: "downloader",
  aliases: ["pinterest", "pin"],
  description: "Download Pinterest media",
})(async (message, match) => {

  const url = match && match.trim();

  if (!url) {
    return message.send("*ᴘʀᴏᴠɪᴅᴇ ᴀ ᴘɪɴᴛᴇʀᴇsᴛ ᴜʀʟ*");
  }

  if (!/^(https?:\/\/)?(www\.)?(pin\.it|pinterest\.[a-z.]+)\/.+/i.test(url)) {
    return message.send("*ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ᴘɪɴᴛᴇʀᴇsᴛ ᴜʀʟ*");
  }

  await message.react("⬇️");

  try {
    const api = `https://social-media-downloader-api-s7.onrender.com/sylove?url=${encodeURIComponent(url)}`;

    const { data } = await axios.get(api);

    if (data.status !== "success") {
      await message.react("❌");
      return message.send("*ꜰᴀɪʟᴇᴅ ᴛᴏ ꜰᴇᴛᴄʜ ᴍᴇᴅɪᴀ, ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ*");
    }


    const media = data.video_url || 
                 data.image_url || 
                 data.url || 
                 data.download || 
                 data.result?.video || 
                 data.result?.image || 
                 data.result?.url || 
                 data.result?.media;

    if (!media) {
      await message.react("❌");
      return message.send("*ɴᴏ ᴍᴇᴅɪᴀ ꜰᴏᴜɴᴅ*");
    }

    const title = data.title || "Pinterest Media";
    const caption = `> 乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ\n\n` +
                   `📌 *Title:* ${title}\n` +
                   `🔗 *Source:* ${url}`;

    const contextInfo = {
      externalAdReply: {
        title: "乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ 𝓑𝐎т",
        body: "ᴘᴏᴡᴇʀᴇᴅ ʙʏ 乙- 𝓡𝐎᙭ςㄚ",
        mediaType: 1,
        thumbnailUrl: "https://ibb.co/WYNWBMx",   // optional thumbnail
        sourceUrl: url,
        renderLargerThumbnail: false,
      },
    };

    if (media.includes(".mp4") || data.video_url || data.result?.video) {
      await message.send({
        video: { url: media },
        caption: caption,
        contextInfo,
      });
    } else {
      await message.send({
        image: { url: media },
        caption: caption,
        contextInfo,
      });
    }

    await message.react("✅");

  } catch (err) {
    console.log("Pinterest Downloader Error:", err);
    await message.react("❌");
    return message.send("*ᴇʀʀᴏʀ ᴏᴄᴄᴜʀʀᴇᴅ*");
  }
});