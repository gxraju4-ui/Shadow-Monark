import axios from "axios";
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import fs from "fs";
import path from "path";
import os from "os";

import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";
import { getTheme } from "../Themes/themes.js";

const theme = getTheme();

ffmpeg.setFfmpegPath(ffmpegPath);

const DEFAULT_WAVEFORM = new Array(64).fill(60);

/* ===========================
   HELPERS
=========================== */

function resolveBotNumber(conn) {
  if (!conn) return null;
  if (conn.id) return String(conn.id);
  if (conn.user?.id) return String(conn.user.id).split(":")[0];
  return null;
}

function getMentionSettings(botNumber) {
  return {
    enabled:        db.get(botNumber, "mentionaudio",         false) === true,
    songs:          db.get(botNumber, "mentionaudio_songs",   []),
    userSongs:      db.get(botNumber, "mentionaudio_users",   {}),
    image:          db.get(botNumber, "mentionaudio_image",   null),
    title: db.get(botNumber, "mentionaudio_title",    "乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ"),
    body:           db.get(botNumber, "mentionaudio_body",    "🎵 Mention Music"),
    link:           db.get(botNumber, "mentionaudio_link",    "https://wa.me/"),
    ptt:            db.get(botNumber, "mentionaudio_ptt",     true)  === true,
    largeThumb:     db.get(botNumber, "mentionaudio_thumb",   true)  === true,
    forwarded:      db.get(botNumber, "mentionaudio_fwd",     false) === true,
  };
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatStatus(s) {
  const songCount  = s.songs.length;
  const userCount  = Object.keys(s.userSongs).length;

  return (
    `*╔══════════════════════╗*\n` +
    `*〔 🎵 Mention System 〕*\n` +
    `*╚══════════════════════╝*\n\n` +
    `*│ Status :* ${s.enabled ? "ON ✅" : "OFF ❌"}\n` +
    `*│ Songs :* ${songCount} Song${songCount !== 1 ? "s" : ""}\n` +
    `*│ User Songs :* ${userCount}\n` +
    `*│ Image :* ${s.image ? "✅ Set" : "❌ Not set"}\n` +
    `*│ Title :* ${s.title}\n` +
    `*│ Body :* ${s.body}\n` +
    `*│ Link :* ${s.link}\n` +
    `*│ PTT (Voice note) :* ${s.ptt ? "✅ Yes" : "❌ No"}\n` +
    `*│ Large Thumbnail :* ${s.largeThumb ? "✅ Yes" : "❌ No"}\n` +
    `*│ Forwarded tag :* ${s.forwarded ? "✅ Yes" : "❌ No"}\n\n` +
    `*Commands:*\n` +
    `• .mention on/off\n` +
    `• .setmsong <url>\n` +
    `• .delmsong <number>\n` +
    `• .setmimg <url>\n` +
    `• .setmtitle <text>\n` +
    `• .setmbody <text>\n` +
    `• .setmlink <url>\n` +
    `• .setmptt true/false\n` +
    `• .setmforward true/false\n` +
    `• .setmthumb true/false\n` +
    `• .setmuser <number> <url1,url2>\n` +
    `• .listmsongs\n` +
    `• .listmuser`
  );
}

async function convertToOgg(inputPath, oggPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioCodec("libopus")
      .format("ogg")
      .audioBitrate("64k")
      .on("end", resolve)
      .on("error", reject)
      .save(oggPath);
  });
}

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: "arraybuffer" });
  return Buffer.from(res.data);
}

function cleanJid(jid) {
  return String(jid).split("@")[0].split(":")[0];
}

function cleanup(...files) {
  for (const f of files) {
    try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
  }
}

/* ===========================
   .mention on/off  — STATUS
=========================== */

Module({
  command: "mention",
  package: "owner",
  description: "Toggle mention audio & show status",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const input = match?.trim()?.toLowerCase();

  if (input === "on" || input === "off") {
    await message.react("⏳");
    try {
      if (input === "on") db.setHot(botNumber, "mentionaudio", true);
      else                db.delHot(botNumber, "mentionaudio");
      await message.react("✅");
      return message.send(`✅ Mention Audio *${input.toUpperCase()}*`);
    } catch {
      await message.react("❌");
      return message.send("❌ Failed to update Mention Audio.");
    }
  }

  return message.send(formatStatus(getMentionSettings(botNumber)));
});

/* ===========================
   .setmsong <url>
=========================== */

Module({
  command: "setmsong",
  package: "owner",
  description: "Add a song URL to the mention pool",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const url = match?.trim();
  if (!url || !url.startsWith("http"))
    return message.send("❌ Provide a valid URL.\n\nUsage: .setmsong <url>");

  await message.react("⏳");

  const input = match?.trim();

if (!input)
  return message.send("❌ Usage: .setmsong <url1> <url2> ...");

const urls = input
  .split(/\s+/)
  .map(x => x.trim())
  .filter(x => /^https?:\/\//i.test(x));

if (!urls.length)
  return message.send("❌ No valid URLs found.");

const songs = db.get(botNumber, "mentionaudio_songs", []);

// Duplicate remove
const newSongs = urls.filter(u => !songs.includes(u));

songs.push(...newSongs);

db.set(botNumber, "mentionaudio_songs", songs);

await message.react("✅");

return message.send(
`✅ Added ${newSongs.length} new song(s).

🎵 Total Songs: ${songs.length}`
);

});

/* ===========================
   .delmsong <number>
=========================== */

Module({
  command: "delmsong",
  package: "owner",
  description: "Delete a song from the mention pool by index",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const songs = db.get(botNumber, "mentionaudio_songs", []);
  if (!songs.length) return message.send("❌ No songs in the pool.");

  const index = parseInt(match?.trim(), 10);
  if (isNaN(index) || index < 1 || index > songs.length)
    return message.send(`❌ Invalid number. Use 1–${songs.length}.`);

  const removed = songs.splice(index - 1, 1)[0];
  db.setHot(botNumber, "mentionaudio_songs", songs);

  await message.react("✅");
  return message.send(
    `✅ Song #${index} removed.\nURL was: ${removed}\nRemaining: *${songs.length}*`
  );
});

/* ===========================
   .listmsongs
=========================== */

Module({
  command: "listmsongs",
  package: "owner",
  description: "List all songs in the mention pool",
})(async (message) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const songs = db.get(botNumber, "mentionaudio_songs", []);
  if (!songs.length) return message.send("🎵 Song pool is empty.\n\nAdd with: .setmsong <url>");

  const list = songs.map((url, i) => `*${i + 1}.* ${url}`).join("\n");
  return message.send(`*🎵 Mention Song Pool (${songs.length}):*\n\n${list}`);
});

/* ===========================
   .setmimg <url>
=========================== */

Module({
  command: "setmimg",
  package: "owner",
  description: "Set custom thumbnail image URL for mention audio",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const url = match?.trim();
  if (!url || !url.startsWith("http"))
    return message.send("❌ Provide a valid image URL.\n\nUsage: .setmimg <url>");

  await message.react("⏳");
  db.setHot(botNumber, "mentionaudio_image", url);
  await message.react("✅");
  return message.send("✅ Mention image updated!");
});

/* ===========================
   .setmtitle <text>
=========================== */

Module({
  command: "setmtitle",
  package: "owner",
  description: "Set the title text for mention audio card",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const text = match?.trim();
  if (!text) return message.send("❌ Provide a title.\n\nUsage: .setmtitle <text>");

  db.setHot(botNumber, "mentionaudio_title", text);
  await message.react("✅");
  return message.send(`✅ Title set to:\n${text}`);
});

/* ===========================
   .setmbody <text>
=========================== */

Module({
  command: "setmbody",
  package: "owner",
  description: "Set the body text for mention audio card",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const text = match?.trim();
  if (!text) return message.send("❌ Provide body text.\n\nUsage: .setmbody <text>");

  db.setHot(botNumber, "mentionaudio_body", text);
  await message.react("✅");
  return message.send(`✅ Body set to:\n${text}`);
});

/* ===========================
   .setmlink <url>
=========================== */

Module({
  command: "setmlink",
  package: "owner",
  description: "Set the source URL for mention audio card",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const url = match?.trim();
  if (!url || !url.startsWith("http"))
    return message.send("❌ Provide a valid URL.\n\nUsage: .setmlink <url>");

  db.setHot(botNumber, "mentionaudio_link", url);
  await message.react("✅");
  return message.send(`✅ Link set to:\n${url}`);
});

/* ===========================
   .setmptt true/false
=========================== */

Module({
  command: "setmptt",
  package: "owner",
  description: "Toggle PTT (voice note) mode for mention audio",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const val = match?.trim()?.toLowerCase();
  if (val !== "true" && val !== "false")
    return message.send("❌ Usage: .setmptt true/false");

  db.setHot(botNumber, "mentionaudio_ptt", val === "true");
  await message.react("✅");
  return message.send(`✅ PTT (Voice note) set to *${val.toUpperCase()}*`);
});

/* ===========================
   .setmforward true/false
=========================== */

Module({
  command: "setmforward",
  package: "owner",
  description: "Toggle forwarded tag on mention audio",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const val = match?.trim()?.toLowerCase();
  if (val !== "true" && val !== "false")
    return message.send("❌ Usage: .setmforward true/false");

  db.setHot(botNumber, "mentionaudio_fwd", val === "true");
  await message.react("✅");
  return message.send(`✅ Forwarded tag set to *${val.toUpperCase()}*`);
});

/* ===========================
   .setmthumb true/false
=========================== */

Module({
  command: "setmthumb",
  package: "owner",
  description: "Toggle large thumbnail on mention audio card",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const val = match?.trim()?.toLowerCase();
  if (val !== "true" && val !== "false")
    return message.send("❌ Usage: .setmthumb true/false");

  db.setHot(botNumber, "mentionaudio_thumb", val === "true");
  await message.react("✅");
  return message.send(`✅ Large Thumbnail set to *${val.toUpperCase()}*`);
});

/* ===========================
   .setmuser <number> <url1,url2,...>
=========================== */

Module({
  command: "setmuser",
  package: "owner",
  description: "Set custom song(s) for a specific user number",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const parts = match?.trim()?.split(/\s+/);
  if (!parts || parts.length < 2)
    return message.send(
      "❌ Usage: .setmuser <number> <url1,url2,...>\n\nExample: .setmuser 8801XXXXXXXXX https://song1.mp3,https://song2.mp3"
    );

  const userNumber = parts[0].replace(/[^0-9]/g, "");
  const urls = parts.slice(1).join(" ").split(",").map(u => u.trim()).filter(u => u.startsWith("http"));

  if (!userNumber) return message.send("❌ Invalid number.");
  if (!urls.length)  return message.send("❌ No valid URLs provided.");

  const userSongs = db.get(botNumber, "mentionaudio_users", {});
  userSongs[userNumber] = urls;
  db.setHot(botNumber, "mentionaudio_users", userSongs);

  await message.react("✅");
  return message.send(
    `✅ Set *${urls.length}* song(s) for user *${userNumber}*\n\n` +
    urls.map((u, i) => `${i + 1}. ${u}`).join("\n")
  );
});

/* ===========================
   .delmuser <number>
=========================== */

Module({
  command: "delmuser",
  package: "owner",
  description: "Remove custom songs for a specific user",
})(async (message, match) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const userNumber = match?.trim()?.replace(/[^0-9]/g, "");
  if (!userNumber) return message.send("❌ Usage: .delmuser <number>");

  const userSongs = db.get(botNumber, "mentionaudio_users", {});

  if (!userSongs[userNumber])
    return message.send(`❌ No custom songs found for *${userNumber}*`);

  delete userSongs[userNumber];
  db.setHot(botNumber, "mentionaudio_users", userSongs);

  await message.react("✅");
  return message.send(`✅ Custom songs removed for *${userNumber}*`);
});

/* ===========================
   .listmuser
=========================== */

Module({
  command: "listmuser",
  package: "owner",
  description: "List all users with custom mention songs",
})(async (message) => {
  if (!message.isFromMe) return message.send(theme.isfromMe);

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return message.send("❌ Bot number not found.");

  const userSongs = db.get(botNumber, "mentionaudio_users", {});
  const entries   = Object.entries(userSongs);

  if (!entries.length)
    return message.send("📋 No users have custom songs set.\n\nUse: .setmuser <number> <url1,url2>");

  const list = entries
    .map(([num, urls], i) =>
      `*${i + 1}. +${num}*\n` +
      urls.map((u, j) => `   ${j + 1}. ${u}`).join("\n")
    )
    .join("\n\n");

  return message.send(`*👤 User Custom Songs (${entries.length}):*\n\n${list}`);
});

/* ===========================
   AUTO MENTION AUDIO HANDLER
=========================== */

Module({ on: "text" })(async (message) => {

  const botNumber = resolveBotNumber(message.conn);
  if (!botNumber) return;

  const s = getMentionSettings(botNumber);
  if (!s.enabled) return;

  const mentions = message.mentions || [];
  if (!mentions.length) return;

  // ── Check if bot is mentioned ──────────────────────────────
  const botLid = cleanJid(message.conn?.user?.lid || "");
  const botNum = cleanJid(message.conn?.user?.id  || "");

  const isBotMentioned = mentions.some(jid => {
    const m = cleanJid(jid);
    return m === botLid || m === botNum;
  });

  if (!isBotMentioned) return;

  // ── Pick song URL ──────────────────────────────────────────
  // Per-user song overrides global pool
  const senderNumber = cleanJid(message.sender || message.from || "");
  let songUrl = null;

  const userSongList = s.userSongs[senderNumber];
  if (userSongList && userSongList.length) {
    songUrl = pickRandom(userSongList);
  } else if (s.songs.length) {
    songUrl = pickRandom(s.songs);
  }

  if (!songUrl) {
    // No song configured — do nothing silently
    return;
  }

  // ── Temp files ─────────────────────────────────────────────
const stamp = Date.now();

const ext = songUrl.toLowerCase().includes(".mp4")
  ? "mp4"
  : "mp3";

const inputPath = path.join(
  os.tmpdir(),
  `mention_${stamp}.${ext}`
);

const oggPath = path.join(
  os.tmpdir(),
  `mention_${stamp}.ogg`
);
  try {

    // Download song
const mediaBuffer = await fetchBuffer(songUrl);
fs.writeFileSync(inputPath, mediaBuffer);
    // Convert to ogg/opus for PTT
await convertToOgg(inputPath, oggPath);
    const voiceBuffer = fs.readFileSync(oggPath);

    // Thumbnail
    let thumbnailBuffer = null;
    if (s.image) {
      try {
        thumbnailBuffer = await fetchBuffer(s.image);
      } catch {
        thumbnailBuffer = null;
      }
    }

    // Build message payload
    const msgPayload = {
      audio:    voiceBuffer,
      mimetype: "audio/ogg; codecs=opus",
      ptt:      s.ptt,
      waveform: DEFAULT_WAVEFORM,

      contextInfo: {
        forwardingScore: s.forwarded ? 1 : 0,
        isForwarded:     s.forwarded,

        externalAdReply: {
          showAdAttribution:    false,
          title:                s.title,
          body:                 s.body,
          mediaType:            1,
          renderLargerThumbnail: s.largeThumb,
          ...(thumbnailBuffer ? { thumbnail: thumbnailBuffer } : {}),
          sourceUrl:            s.link,
          containsAutoReply:    true,
        },
      },
    };

    await message.conn.sendMessage(
      message.from,
      msgPayload,
      { quoted: message.raw }
    );

    await message.react("🎵");

  } catch (e) {
    console.log("MENTION AUDIO ERROR:", e);
  } finally {
    cleanup(inputPath, oggPath);
  }

});