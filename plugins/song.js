import axios from "axios";
import yts from "yt-search";
import { Module } from "../lib/plugins.js";

Module({
  command: "song",
  package: "youtube",
  description: "Search and download audio song",
})(async (message, match) => {
  try {
    const query = (match || "").trim();
    if (!query) return message.send("*Eɴᴛᴇʀ Sᴏɴɢ Nᴀᴍᴇ*\n\n`*.song Tum Hi Ho*`");

    await message.react("🔍");
    const search = await yts(query);
    if (!search?.videos?.length) {
      await message.react("❌");
      return message.send("❌ Song not found. Try another spelling or song name.");
    }
    const video = search.videos[0];
    await message.react("⬇️");

    // Try the current downloader endpoint first, then the older endpoint.
    const endpoints = [
      `http://rabbitapi.zone.id/api/song?url=${encodeURIComponent(video.url)}`,
      `http://rabbitapi.zone.id/api/song?url=${encodeURIComponent(video.url)}`,
    ];
    let audioUrl = null, title = video.title;
    let lastError;
    for (const apiUrl of endpoints) {
      try {
        const { data } = await axios.get(apiUrl, {
          timeout: 45000,
          headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
        });
        const result = data?.result || data?.data || data;
        audioUrl = result?.audio || result?.mp3 || result?.url || result?.download || result?.downloadUrl;
        if (audioUrl && typeof audioUrl === "object") audioUrl = audioUrl.url || audioUrl.link;
        title = result?.title || video.title;
        if (audioUrl) break;
      } catch (e) { lastError = e; }
    }
    if (!audioUrl) {
      console.error("[SONG API ERROR]", lastError?.message || "No audio URL in responses");
      await message.react("❌");
      return message.send("⚠️ Song download server unavailable. Please try again later.");
    }

    await message.send({ audio: { url: audioUrl }, mimetype: "audio/mpeg", fileName: `${String(title).replace(/[\\/:*?\"<>|]/g, "_")}.mp3` });
    await message.react("✅");
  } catch (err) {
    console.error("[SONG ERROR]", err);
    await message.react("❌").catch(() => {});
    return message.send(err?.code === "ECONNABORTED" ? "⏳ Server timeout, try again later" : "⚠️ Song search/download failed. Try again later.");
  }
});
