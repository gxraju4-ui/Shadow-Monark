// plugins/antigroupmention.js
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";

const DEBUG = true;
const debug = (...args) => DEBUG && console.debug("[antigroupmention]", ...args);

function getBotNumberFromConn(conn) {
  const id = conn?.user?.id || conn?.user?.jid || conn?.user || null;
  if (!id) return "unknown";
  return String(id).split("@")[0];
}

function modeKeyFor(groupJid) {
  return `antigroupmention:${groupJid}:mode`;
}
function msgKeyFor(groupJid) {
  return `antigroupmention:${groupJid}:msg`;
}
function warnKeyFor(groupJid, sender) {
  return `antigroupmention:${groupJid}:warn:${sender}`;
}

function statusText(mode, customMsg) {
  let modeLabel = "❌ OFF";
  if (mode === "on") modeLabel = "🗑️ Delete Only";
  if (mode === "kick") modeLabel = "🚫 Kick Mode (instant)";
  if (mode === "warn") modeLabel = "⚠️ Warning Mode (3 warns = kick)";

  return (
`🛡️ ANTI GROUP MENTION SETTINGS

• Status    : ${modeLabel}
• Custom msg: ${customMsg ? "✅ Set" : "❌ Not Set"}

Usage:
.antigroupmention on
.antigroupmention off
.antigroupmention set delete
.antigroupmention set kick
.antigroupmention set warn
.antigroupmention setmsg <message>
.antigroupmention delmsg

Blocks @mentions from non-admins in this group.`
  );
}

Module({
  command: "antigroupmention",
  package: "group",
  description: "Block @mentions from non-admins in groups",
  aliases: ["antigmention", "antimention"],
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
      return message.send("✅ Anti Group Mention turned ON! (delete only)");
    }

    if (sub === "off") {
      db.setHot(botNumber, modeKey, false);
      return message.send("❌ Anti Group Mention turned OFF!");
    }

    if (sub === "set" && ["kick", "delete", "warn"].includes((parts[1] || "").toLowerCase())) {
      const modeArg = parts[1].toLowerCase();
      const mode = modeArg === "delete" ? "on" : modeArg;
      db.setHot(botNumber, modeKey, mode);
      const label = mode === "on" ? "Delete Only" : mode === "kick" ? "Kick Mode" : "Warning Mode";
      return message.send(`✅ Anti Group Mention set to ${label}!`);
    }

    if (sub === "setmsg") {
      const customMsg = parts.slice(1).join(" ").trim();
      if (!customMsg) {
        return message.send(
          "⚠️ Please provide a message!\n\nExample: .antigroupmention setmsg @user mentioning is not allowed!\n\nUse @user where you want the person's tag."
        );
      }
      db.setHot(botNumber, msgKey, customMsg);
      return message.send(`✅ Custom message set!\n\n> ${customMsg}`);
    }

    if (sub === "delmsg") {
      if (!currentMsg) return message.send("❌ No custom message is set.");
      db.setHot(botNumber, msgKey, "");
      return message.send("🗑️ Custom message removed!");
    }

    return message.send(statusText(currentMode, currentMsg));
  } catch (err) {
    console.error("[antigroupmention][command]", err);
    return message.send("❌ Error while processing command.");
  }
});

Module({
  on: "text",
  package: "group",
  description: "Anti Group Mention enforcement",
})(async (message) => {
  try {
    if (!message || !message.isGroup) return;

    const mentioned =
      message.mentionedJid ||
      message.message?.extendedTextMessage?.contextInfo?.mentionedJid ||
      message.msg?.contextInfo?.mentionedJid ||
      [];

    if (!Array.isArray(mentioned) || mentioned.length === 0) return;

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
    const tag = `@${String(sender).split("@")[0]}`;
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
      const text = customBase || `🚫 ${tag} was kicked for mentioning someone!`;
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
        const text = customBase
          ? `⚠️ (${warns}/3)\n${customBase}`
          : `⚠️ ${tag} do not mention others (${warns}/3)`;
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
    console.error("[antigroupmention] enforcement error:", error);
  }
});
