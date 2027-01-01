// plugins/autoreply.js
import fs from "fs";
import path from "path";
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";

const DEBUG = true;
const debug = (...args) => DEBUG && console.debug("[autoreply]", ...args);

const STORE_DIR = path.join(process.cwd(), "data", "autoreply");
if (!fs.existsSync(STORE_DIR)) fs.mkdirSync(STORE_DIR, { recursive: true });

const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 per user per day, same as original

const MEDIA_EXT = {
  imageMessage: "jpg",
  videoMessage: "mp4",
  audioMessage: "mp3",
  stickerMessage: "webp",
  documentMessage: "bin",
};

// ======================
// HELPERS
// ======================

function getBotNumberFromConn(conn) {
  const id = conn?.user?.id || conn?.user?.jid || conn?.user || null;
  if (!id) return "unknown";
  return String(id).split("@")[0];
}

function enabledKeyFor() {
  return "autoreply:enabled";
}
function dataKeyFor() {
  return "autoreply:data";
}
function sentKeyFor() {
  return "autoreply:sent";
}

async function sendGreeting(message, entry) {
  if (entry.kind === "text") {
    return message.conn.sendMessage(message.from, { text: entry.text });
  }
  const filePath = path.join(STORE_DIR, entry.file);
  if (!fs.existsSync(filePath)) throw new Error("Saved greeting media nahi mili.");
  const buffer = fs.readFileSync(filePath);

  if (entry.mediaType === "stickerMessage") {
    return message.conn.sendMessage(message.from, { sticker: buffer });
  }
  const contentKey = entry.mediaType.replace("Message", "");
  return message.conn.sendMessage(message.from, {
    [contentKey]: buffer,
    caption: entry.caption || undefined,
    mimetype: entry.mimetype || undefined,
    ptt: entry.mediaType === "audioMessage" ? true : undefined,
  });
}

// ======================
// COMMAND HANDLER
// ======================

Module({
  command: "autoreply",
  package: "owner",
  description: "WhatsApp Business jaisa greeting message set karo (DM par, sirf owner)",
})(async (message, match) => {
  try {
    if (!(message.isFromMe || message.isfromMe)) {
      return message.send("_Only bot owner can use this command._");
    }

    const botNumber = getBotNumberFromConn(message.conn);
    const raw = (match || "").trim();
    const sub = (raw.split(/\s+/)[0] || "").toLowerCase();

    const enabledKey = enabledKeyFor();
    const dataKey = dataKeyFor();

    const enabled = db.get(botNumber, enabledKey, false) === true;
    const data = db.get(botNumber, dataKey, null);

    if (!sub) {
      return message.send(
`💬 AUTOREPLY SETTINGS

• Status         : ${enabled ? "✅ ON" : "❌ OFF"}
• Saved greeting : ${data ? data.kind.toUpperCase() : "None"}

Usage:
.autoreply on
.autoreply off
.autoreply set  (reply to a message with this)
.autoreply get
.autoreply delete`
      );
    }

    if (sub === "on" || sub === "off") {
      if (sub === "on" && !data) {
        return message.send("❌ Set a greeting first: .autoreply set (reply to a message)");
      }
      db.setHot(botNumber, enabledKey, sub === "on");
      return message.send(`✅ AutoReply turned ${sub === "on" ? "ON" : "OFF"}`);
    }

    if (sub === "set") {
      const q = message.quoted;
      if (!q) {
        return message.send("❌ Reply to a message and use .autoreply set");
      }

      let entry;
      if (MEDIA_EXT[q.type]) {
        const buffer = await q.download();
        if (!buffer) {
          return message.send("❌ Media download fail ho gaya, dubara try karo.");
        }

        const old = db.get(botNumber, dataKey, null);
        if (old?.kind === "media" && old.file) {
          const oldPath = path.join(STORE_DIR, old.file);
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        const fileName = `${botNumber}_greeting_${Date.now()}.${MEDIA_EXT[q.type]}`;
        fs.writeFileSync(path.join(STORE_DIR, fileName), buffer);
        entry = {
          kind: "media",
          mediaType: q.type,
          mimetype: q.mimetype || "",
          caption: q.body || "",
          file: fileName,
        };
      } else {
        const text = q.body || q.text || "";
        if (!text) {
          return message.send("❌ Yeh message type abhi greeting me support nahi hai.");
        }
        entry = { kind: "text", text };
      }

      db.setHot(botNumber, dataKey, entry);
      return message.send("✅ Greeting message save ho gaya! On karne ke liye: .autoreply on");
    }

    if (sub === "get") {
      if (!data) return message.send("❌ Koi greeting saved nahi hai.");
      try {
        await sendGreeting(message, data);
      } catch (e) {
        return message.send(`❌ Error: ${e.message}`);
      }
      return;
    }

    if (sub === "delete") {
      if (data?.kind === "media" && data.file) {
        const p = path.join(STORE_DIR, data.file);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      db.setHot(botNumber, dataKey, null);
      db.setHot(botNumber, enabledKey, false);
      return message.send("🗑️ Greeting message deleted");
    }

    return message.send("❌ Invalid option. Use: on, off, set, get, delete");
  } catch (err) {
    console.error("[autoreply][command]", err);
    return message.send("❌ Error while processing command.");
  }
});

// ======================
// ENFORCEMENT SYSTEM (DM greeting)
// ======================

Module({
  on: "text",
  package: "owner",
  description: "AutoReply DM greeting system",
})(async (message) => {
  try {
    if (!message || message.isGroup) return;
    if (message.isFromMe || message.isfromMe) return;

    const botNumber = getBotNumberFromConn(message.conn);
    const enabled = db.get(botNumber, enabledKeyFor(), false) === true;
    if (!enabled) return;

    const data = db.get(botNumber, dataKeyFor(), null);
    if (!data) return;

    const jid = message.from;
    const sentMap = db.get(botNumber, sentKeyFor(), {}) || {};
    const last = sentMap[jid] || 0;
    if (Date.now() - last < COOLDOWN_MS) return;

    sentMap[jid] = Date.now();
    db.setHot(botNumber, sentKeyFor(), sentMap);

    await sendGreeting(message, data);
    debug("Sent greeting to", jid);
  } catch (error) {
    console.error("[autoreply] enforcement error:", error);
  }
});
