// plugins/tts.js
import axios from "axios";
import { Module } from "../lib/plugins.js";

// Google Translate TTS (no API key)
function buildTtsUrl(text, lang = "en") {
  const q = encodeURIComponent(text.slice(0, 200));
  return `https://translate.google.com/translate_tts?ie=UTF-8&q=${q}&tl=${lang}&client=tw-ob`;
}

Module({
  command: "tts",
  package: "tools",
  description: "Convert text to speech audio",
  aliases: ["say", "speak"],
})(async (message, match) => {
  try {
    let text = (match || "").trim();
    let lang = "en";

    // Optional: .tts en|hi|bn Hello world
    const parts = text.split(/\s+/);
    if (parts.length >= 2 && /^[a-z]{2}(-[a-z]{2})?$/i.test(parts[0])) {
      lang = parts[0].toLowerCase();
      text = parts.slice(1).join(" ").trim();
    }

    if (!text) {
      return message.send(
        "*Text to Speech*\n\nUsage:\n`.tts Hello world`\n`.tts en Hello`\n`.tts hi Namaste`\n`.tts es Hola`\n\nDefault language: en"
      );
    }

    if (text.length > 200) {
      return message.send("❌ Text too long (max 200 characters).");
    }

    await message.react("🔊");

    const url = buildTtsUrl(text, lang);

    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 20000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Referer: "https://translate.google.com/",
      },
    });

    const buffer = Buffer.from(res.data);
    if (!buffer || buffer.length < 100) {
      return message.send("❌ Failed to generate speech. Try again.");
    }

    await message.send({
      audio: buffer,
      mimetype: "audio/mpeg",
      ptt: true,
      fileName: "tts.mp3",
    });

    await message.react("✅");
  } catch (err) {
    console.error("[TTS ERROR]", err?.message || err);
    return message.send("⚠️ TTS failed. Please try again.");
  }
});
