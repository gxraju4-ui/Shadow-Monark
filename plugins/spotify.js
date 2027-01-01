import axios from "axios";
import yts from "yt-search";
import { Module } from "../lib/plugins.js";

Module({
  command: "spotify",
  package: "youtube",
  description: "Search & play song (Spotify style via YouTube)",
  aliases: ["sp", "spot"],
})(async (message, match) => {
  try {
    if (!match) {
      return message.send(
        "*Enter song name*\n\n`*.spotify Shape of You*`\n`*.spotify Blinding Lights The Weeknd*`"
      );
    }

    await message.react("💚");

    // Search on YouTube (Spotify tracks usually have official audio / lyrics videos)
    const search = await yts(`${match} official audio`);

    if (!search.videos || search.videos.length === 0) {
      // fallback without "official audio"
      const search2 = await yts(match);
      if (!search2.videos || search2.videos.length === 0) {
        return message.send("❌ Song not found on Spotify/YouTube");
      }
      search.videos = search2.videos;
    }

    const video = search.videos[0];

    await message.send({
      text:
        `💚 *Spotify Search*\n\n` +
        `🎵 *${video.title}*\n` +
        `👤 ${video.author?.name || "Unknown"}\n` +
        `⏱️ ${video.timestamp || "?"}\n` +
        `🔗 ${video.url}`,
    });

    const apiUrl = `http://rabbitapi.zone.id/api/song?url=${encodeURIComponent(
      video.url
    )}`;

    const response = await axios.get(apiUrl, {
      timeout: 60000,
      headers: { Accept: "application/json" },
    });

    const data = response.data;

    if (!data || !data.success || !data.result) {
      return message.send("❌ Failed to get audio");
    }

    const audioUrl =
      data.result.audio ||
      data.result.mp3 ||
      data.result.url ||
      data.result.download;

    if (!audioUrl) {
      return message.send("❌ Audio URL not found");
    }

    await message.send({
      audio: { url: audioUrl },
      mimetype: "audio/mpeg",
      fileName: `${data.result.title || video.title}.mp3`,
      contextInfo: {
        externalAdReply: {
          title: data.result.title || video.title,
          body: "💚 Spotify • 乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ",
          mediaType: 2,
          thumbnailUrl: video.thumbnail,
          sourceUrl: video.url,
          renderLargerThumbnail: true,
          showAdAttribution: true,
        },
      },
    });

    await message.react("✅");
  } catch (err) {
    console.error("[SPOTIFY ERROR]", err);
    if (err.code === "ECONNABORTED") {
      return message.send("⏳ Server timeout, try again later");
    }
    return message.send("⚠️ Spotify play failed");
  }
});
