import axios from "axios";
import yts from "yt-search";
import { Module } from "../lib/plugins.js";

Module({
  command: "video",
  package: "youtube",
  description: "Download YouTube video by name or URL",
  aliases: ["ytv", "ytmp4"],
})(async (message, match) => {
  try {
    if (!match) {
      return message.send(
        "*Enter video name or YouTube URL*\n\n`*.video Never Gonna Give You Up*`\n`*.video https://youtu.be/dQw4w9WgXcQ*`"
      );
    }

    await message.react("🎬");

    let videoUrl = match.trim();
    let videoMeta = null;

    const isUrl = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(videoUrl);

    if (!isUrl) {
      const search = await yts(match);
      if (!search.videos || search.videos.length === 0) {
        return message.send("❌ Video not found");
      }
      videoMeta = search.videos[0];
      videoUrl = videoMeta.url;
    } else {
      try {
        const search = await yts(videoUrl);
        if (search.videos && search.videos.length > 0) {
          videoMeta = search.videos[0];
        }
      } catch {}
    }

    await message.send({
      text: `🔍 *Downloading...*\n\n_${videoMeta?.title || match}_`,
    });

    const apiUrl = `https://rabbitapi.nett.to/api/ytmp4?url=${encodeURIComponent(videoUrl)}`;

    const response = await axios.get(apiUrl, {
      timeout: 90000,
      headers: { Accept: "application/json" },
    });

    const data = response.data;

    if (!data || !data.status) {
      return message.send("❌ Failed to fetch video");
    }

    // Prefer 360p for WhatsApp size limits, fallback to any available
    const videoMap = data.download?.video || {};
    let downloadUrl =
      videoMap["360p"]?.url ||
      videoMap["480p"]?.url ||
      videoMap["720p"]?.url ||
      videoMap["240p"]?.url ||
      Object.values(videoMap)[0]?.url;

    if (!downloadUrl) {
      return message.send("❌ Video download URL not found");
    }

    const title = data.metadata?.title || videoMeta?.title || "video";
    const thumb = data.metadata?.thumbnail || videoMeta?.thumbnail;

    await message.send({
      video: { url: downloadUrl },
      mimetype: "video/mp4",
      fileName: `${title}.mp4`,
      caption: `🎬 *${title}*\n\n✅ Powered 𝓡𝐎᙭ςㄚ`,
      contextInfo: thumb
        ? {
            externalAdReply: {
              title: title,
              body: "🎬 YouTube Video",
              mediaType: 1,
              thumbnailUrl: thumb,
              sourceUrl: videoUrl,
              renderLargerThumbnail: true,
            },
          }
        : undefined,
    });

    await message.react("✅");
  } catch (err) {
    console.error("[VIDEO ERROR]", err);
    if (err.code === "ECONNABORTED") {
      return message.send("⏳ Server timeout, try again later");
    }
    return message.send("⚠️ Video download failed");
  }
});
