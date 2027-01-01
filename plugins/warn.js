// plugins/warn.js
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";

function getBotNumberFromConn(conn) {
  const id = conn?.user?.id || conn?.user?.jid || conn?.user || null;
  if (!id) return "unknown";
  return String(id).split("@")[0].split(":")[0];
}

function warnKey(groupJid, userJid) {
  return `warns:${groupJid}:${userJid}`;
}

function resolveTarget(message, match) {
  // Quoted user
  if (message.quoted?.sender || message.quoted?.participant) {
    return message.quoted.sender || message.quoted.participant;
  }
  // Mention
  const mentions =
    message.mentionedJid ||
    message.message?.extendedTextMessage?.contextInfo?.mentionedJid ||
    [];
  if (Array.isArray(mentions) && mentions[0]) return mentions[0];

  // Number in text
  const num = String(match || "").replace(/[^0-9]/g, "");
  if (num.length >= 8) return `${num}@s.whatsapp.net`;
  return null;
}

Module({
  command: "warn",
  package: "group",
  description: "Warn a group member (3 warns = kick)",
})(async (message, match) => {
  try {
    if (!message.isGroup) {
      return message.send("❌ This command only works in groups.");
    }

    await message.loadGroupInfo?.();

    const isAdmin = !!message.isAdmin;
    const isOwner = !!(message.isFromMe || message.isfromMe);
    if (!isAdmin && !isOwner) {
      return message.send("_Only group admins or the bot owner can use this command._");
    }
    if (!message.isBotAdmin) {
      return message.send("_Bot needs admin privileges to warn/kick._");
    }

    const target = resolveTarget(message, match);
    if (!target) {
      return message.send(
        "⚠️ Usage:\n• .warn @user [reason]\n• Reply to a message with .warn [reason]"
      );
    }

    // Don't warn admins/owner/bot
    const targetNum = String(target).split("@")[0];
    const botNum = getBotNumberFromConn(message.conn);
    if (targetNum === botNum) {
      return message.send("❌ Cannot warn the bot.");
    }

    // Strip reason from match if number was used
    let reason = (match || "").trim();
    reason = reason.replace(/@\d+/g, "").replace(/\d{8,}/g, "").trim() || "No reason provided";

    const botNumber = getBotNumberFromConn(message.conn);
    const key = warnKey(message.from, target);
    const current = Number(db.get(botNumber, key, 0)) || 0;
    const next = current + 1;
    db.setHot(botNumber, key, next);

    const tag = `@${targetNum}`;

    if (next >= 3) {
      db.setHot(botNumber, key, 0);
      await message.send(
        `🚫 *WARN SYSTEM*\n\n${tag} reached *3/3* warnings.\nReason: ${reason}\n\nUser has been kicked.`,
        { mentions: [target] }
      );
      await new Promise((r) => setTimeout(r, 400));
      try {
        if (typeof message.removeParticipant === "function") {
          await message.removeParticipant([target]);
        } else if (message.conn?.groupParticipantsUpdate) {
          await message.conn.groupParticipantsUpdate(message.from, [target], "remove");
        }
      } catch (e) {
        return message.send("⚠️ Kick failed. Make sure bot is admin.");
      }
      return;
    }

    return message.send(
      `⚠️ *WARN*\n\nUser: ${tag}\nWarns: *${next}/3*\nReason: ${reason}\n\n_At 3 warnings the user will be kicked._`,
      { mentions: [target] }
    );
  } catch (err) {
    console.error("[warn]", err);
    return message.send("❌ Failed to warn user.");
  }
});

Module({
  command: "warns",
  package: "group",
  description: "Check warning count of a user",
  aliases: ["warnings", "checkwarn"],
})(async (message, match) => {
  try {
    if (!message.isGroup) {
      return message.send("❌ This command only works in groups.");
    }

    const target = resolveTarget(message, match) || message.sender;
    const botNumber = getBotNumberFromConn(message.conn);
    const key = warnKey(message.from, target);
    const count = Number(db.get(botNumber, key, 0)) || 0;
    const tag = `@${String(target).split("@")[0]}`;

    return message.send(
      `📋 *Warnings*\n\nUser: ${tag}\nCount: *${count}/3*`,
      { mentions: [target] }
    );
  } catch (err) {
    console.error("[warns]", err);
    return message.send("❌ Failed to fetch warnings.");
  }
});

Module({
  command: "resetwarn",
  package: "group",
  description: "Reset warnings of a user",
  aliases: ["delwarn", "unwarn"],
})(async (message, match) => {
  try {
    if (!message.isGroup) {
      return message.send("❌ This command only works in groups.");
    }

    await message.loadGroupInfo?.();

    const isAdmin = !!message.isAdmin;
    const isOwner = !!(message.isFromMe || message.isfromMe);
    if (!isAdmin && !isOwner) {
      return message.send("_Only group admins or the bot owner can use this command._");
    }

    const target = resolveTarget(message, match);
    if (!target) {
      return message.send("⚠️ Usage: .resetwarn @user  or reply with .resetwarn");
    }

    const botNumber = getBotNumberFromConn(message.conn);
    const key = warnKey(message.from, target);
    db.setHot(botNumber, key, 0);

    const tag = `@${String(target).split("@")[0]}`;
    return message.send(`✅ Warnings reset for ${tag}`, { mentions: [target] });
  } catch (err) {
    console.error("[resetwarn]", err);
    return message.send("❌ Failed to reset warnings.");
  }
});
