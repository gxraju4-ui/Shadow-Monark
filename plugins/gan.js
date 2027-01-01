import axios from "axios";
import yts from "yt-search";
import { Module } from "../lib/plugins.js";

Module({
  command: "gan",
  package: "youtube",
  description: "Download song by name (.gan song name)",
})(async (message, match) => {
  try {
    if (!match) {
      return message.send(
        "*Enter song name*\n\n`*.gan Tum Hi Ho*`"
      );
    }

    await message.react("🎧");

    const search = await yts(match);

    if (!search.videos || search.videos.length === 0) {
      return message.send("❌ Song Not Found");
    }

    const video = search.videos[0];

    const apiUrl = `http://rabbitapi.zone.id/api/song?url=${encodeURIComponent(
      video.url
    )}`;

    const response = await axios.get(apiUrl, {
      timeout: 60000,
      headers: {
        Accept: "application/json",
      },
    });

    const data = response.data;

    if (!data || !data.success || !data.result) {
      return message.send("❌ API response invalid");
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
          body: "🎵 Powered By 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ • .gan",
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
    console.error("[GAN ERROR]", err);

    if (err.code === "ECONNABORTED") {
      return message.send("⏳ Server timeout, try again later");
    }

    return message.send("⚠️ Download Failed");
  }
});
