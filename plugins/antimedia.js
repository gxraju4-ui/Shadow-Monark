// plugins/antimedia.js
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";

const DEBUG = true;
const debug = (...args) => DEBUG && console.debug("[antimedia]", ...args);

const MEDIA_TYPES = ["imageMessage", "videoMessage", "documentMessage"];

// ======================
// HELPERS
// ======================

function getBotNumberFromConn(conn) {
  const id = conn?.user?.id || conn?.user?.jid || conn?.user || null;
  if (!id) return "unknown";
  return String(id).split("@")[0];
}

function modeKeyFor(groupJid) {
  return `antimedia:${groupJid}:mode`; // "on" (delete only) | "kick" | "warn"
}
function msgKeyFor(groupJid) {
  return `antimedia:${groupJid}:msg`;
}
function warnKeyFor(groupJid, sender) {
  return `antimedia:${groupJid}:warn:${sender}`;
}

function statusText(mode, customMsg) {
  let modeLabel = "❌ OFF";
  if (mode === "on") modeLabel = "🗑️ Delete Only";
  if (mode === "kick") modeLabel = "🚫 Kick Mode (instant)";
  if (mode === "warn") modeLabel = "⚠️ Warning Mode (3 warns = kick)";

  return (
`🛡️ ANTIMEDIA SETTINGS

• Status    : ${modeLabel}
• Custom msg: ${customMsg ? "✅ Set" : "❌ Not Set"}

Usage:
.antimedia on
.antimedia off
.antimedia set delete
.antimedia set kick
.antimedia set warn
.antimedia setmsg <message>
.antimedia delmsg

Blocks image, video & document from non-admins. Voice notes exempt. Stickers handled by .antisticker separately.`
  );
}

// ======================
// COMMAND HANDLER
// ======================

Module({
  command: "antimedia",
  package: "group",
  description: "Enable/Disable AntiMedia protection (blocks image/video/document from non-admins)",
})(async (message, match) => {
  try {
    if (!message.isGroup) {
      return message.send("❌ This command only works in groups.");
    }

    await message.loadGroupInfo?.();

    const senderIsAdmin = !!message.isAdmin;
    const senderIsOwner = !!(message.isFromMe || message.isfromMe);
    if (!senderIsAdmin && !senderIsOwner) {
      return message.send("_Only group admins or the bot owner can use this command._");
    }

    const botNumber = getBotNumberFromConn(message.conn);
    const groupJid = message.from;
    const modeKey = modeKeyFor(groupJid);
    const msgKey = msgKeyFor(groupJid);

    const raw = (match || "").trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    const sub = (parts[0] || "").toLowerCase();

    const currentMode = db.get(botNumber, modeKey, false);
    const currentMsg = db.get(botNumber, msgKey, "");

    if (!sub) return message.send(statusText(currentMode, currentMsg));

    if (sub === "on") {
      db.setHot(botNumber, modeKey, "on");
      return message.send("✅ AntiMedia turned ON! (delete only)");
    }

    if (sub === "off") {
      db.setHot(botNumber, modeKey, false);
      return message.send("❌ AntiMedia turned OFF!");
    }

    if (sub === "set" && ["kick", "delete", "warn"].includes((parts[1] || "").toLowerCase())) {
      const modeArg = parts[1].toLowerCase();
      const mode = modeArg === "delete" ? "on" : modeArg;
      db.setHot(botNumber, modeKey, mode);
      const label = mode === "on" ? "Delete Only" : mode === "kick" ? "Kick Mode" : "Warning Mode";
      return message.send(`✅ AntiMedia set to ${label}!`);
    }

    if (sub === "setmsg") {
      const customMsg = parts.slice(1).join(" ").trim();
      if (!customMsg) {
        return message.send(
          "⚠️ Please provide a message!\n\nExample: .antimedia setmsg @user media is not allowed!\n\nUse @user where you want the person's tag to appear. If omitted, the tag is added at the start."
        );
      }
      db.setHot(botNumber, msgKey, customMsg);
      return message.send(`✅ AntiMedia custom message set!\n\n> ${customMsg}\n\nThis is only shown in kick or warn mode.`);
    }

    if (sub === "delmsg") {
      if (!currentMsg) return message.send("❌ No custom message is set for antimedia.");
      db.setHot(botNumber, msgKey, "");
      return message.send("🗑️ AntiMedia custom message removed! Default message use hoga ab.");
    }

    return message.send(statusText(currentMode, currentMsg));
  } catch (err) {
    console.error("[antimedia][command]", err);
    return message.send("❌ Error while processing command.");
  }
});

// ======================
// ENFORCEMENT SYSTEM
// ======================

Module({
  on: "text",
  package: "group",
  description: "AntiMedia protection system",
})(async (message) => {
  try {
    if (!message || !message.isGroup) return;
    if (!MEDIA_TYPES.includes(message.type)) return;

    const botNumber = getBotNumberFromConn(message.conn);
    const groupJid = message.from;
    const modeKey = modeKeyFor(groupJid);
    const msgKey = msgKeyFor(groupJid);

    const mode = db.get(botNumber, modeKey, false);
    if (!mode) return;

    try {
      await message.loadGroupInfo?.();
    } catch {}

    const botIsAdmin = !!message.isBotAdmin;
    const senderIsAdmin = !!message.isAdmin;
    const senderIsOwner = !!(message.isFromMe || message.isfromMe);

    if (!botIsAdmin) {
      debug("Bot is not admin");
      return;
    }
    if (senderIsAdmin || senderIsOwner) {
      debug("Admin/Owner ignored");
      return;
    }

    const sender = message.sender || message.key?.participant || "";
    const tag = `@${sender.split("@")[0]}`;
    const customMsg = db.get(botNumber, msgKey, "");
    const customBase = customMsg
      ? /@user/i.test(customMsg)
        ? customMsg.replace(/@user/gi, tag)
        : `${tag} ${customMsg}`
      : null;

    try {
      await message.conn.sendMessage(message.from, { delete: message.key });
    } catch {}

    if (mode === "on") {
      if (customBase) {
        await message.send?.(customBase, { mentions: [sender] }).catch(() => {});
      }
      return;
    }

    if (mode === "kick") {
      const text = customBase || `🚫 ${tag} was kicked for sending media!`;
      await message.send?.(text, { mentions: [sender] }).catch(() => {});
      await new Promise((r) => setTimeout(r, 500));
      try {
        if (typeof message.removeParticipant === "function") {
          await message.removeParticipant([sender]);
        } else if (message.conn?.groupParticipantsUpdate) {
          await message.conn.groupParticipantsUpdate(message.from, [sender], "remove");
        }
      } catch (e) {
        debug("kick failed", e?.message);
      }
      return;
    }

    if (mode === "warn") {
      const warnKey = warnKeyFor(groupJid, sender);
      const warns = (Number(db.get(botNumber, warnKey, 0)) || 0) + 1;

      if (warns < 3) {
        db.setHot(botNumber, warnKey, warns);
        const text = customBase ? `⚠️ (${warns}/3)\n${customBase}` : `⚠️ ${tag} do not send media (${warns}/3)`;
        await message.send?.(text, { mentions: [sender] }).catch(() => {});
        return;
      }

      db.setHot(botNumber, warnKey, 0);
      const text = customBase || `🚫 ${tag} reached 3 warnings — kicked!`;
      await message.send?.(text, { mentions: [sender] }).catch(() => {});
      await new Promise((r) => setTimeout(r, 500));
      try {
        if (typeof message.removeParticipant === "function") {
          await message.removeParticipant([sender]);
        } else if (message.conn?.groupParticipantsUpdate) {
          await message.conn.groupParticipantsUpdate(message.from, [sender], "remove");
        }
      } catch (e) {
        debug("warn-kick failed", e?.message);
      }
    }
  } catch (error) {
    console.error("[antimedia] enforcement error:", error);
  }
});
