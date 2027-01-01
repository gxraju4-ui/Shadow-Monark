// plugins/sudo.js
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";
import config from "../config.js";

function getBotNumberFromConn(conn) {
  const id = conn?.user?.id || conn?.user?.jid || conn?.user || null;
  if (!id) return "unknown";
  return String(id).split("@")[0].split(":")[0].replace(/\D/g, "");
}

function normalizeNum(input) {
  return String(input || "").replace(/\D/g, "");
}

function getSudoList(botNumber) {
  const fromDb = db.get(botNumber, "sudo_list", null);
  if (Array.isArray(fromDb)) return fromDb.map(normalizeNum).filter(Boolean);

  // seed from config
  const seed = String(config.sudo || config.owner || "")
    .split(/[,|]/)
    .map(normalizeNum)
    .filter(Boolean);
  return [...new Set(seed)];
}

function saveSudoList(botNumber, list) {
  db.setHot(botNumber, "sudo_list", [...new Set(list.map(normalizeNum).filter(Boolean))]);
}

export function isSudoUser(conn, jidOrNum) {
  try {
    const botNumber = getBotNumberFromConn(conn);
    const num = normalizeNum(jidOrNum);
    if (!num) return false;
    const list = getSudoList(botNumber);
    const owner = normalizeNum(config.owner);
    return list.includes(num) || (owner && owner === num);
  } catch {
    return false;
  }
}

Module({
  command: "sudo",
  package: "owner",
  description: "Add / remove / list sudo users (owner only)",
})(async (message, match) => {
  try {
    if (!(message.isFromMe || message.isfromMe)) {
      return message.send("_Only the bot owner can manage sudo users._");
    }

    const botNumber = getBotNumberFromConn(message.conn);
    const raw = (match || "").trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    const sub = (parts[0] || "").toLowerCase();

    let list = getSudoList(botNumber);

    // .sudo  → list
    if (!sub || sub === "list") {
      if (list.length === 0) {
        return message.send("📋 *Sudo list is empty.*\n\nUsage:\n• .sudo add @user / number\n• .sudo del @user / number\n• .sudo list");
      }
      const lines = list.map((n, i) => `${i + 1}. ${n}`).join("\n");
      return message.send(`📋 *Sudo Users*\n\n${lines}\n\nTotal: ${list.length}`);
    }

    // resolve target number
    let targetNum = "";
    const mentions =
      message.mentionedJid ||
      message.message?.extendedTextMessage?.contextInfo?.mentionedJid ||
      [];
    if (Array.isArray(mentions) && mentions[0]) {
      targetNum = normalizeNum(mentions[0]);
    } else if (message.quoted?.sender) {
      targetNum = normalizeNum(message.quoted.sender);
    } else {
      targetNum = normalizeNum(parts[1] || parts[0]);
    }

    if (sub === "add") {
      if (!targetNum || targetNum.length < 8) {
        return message.send("⚠️ Usage: `.sudo add @user` or `.sudo add 9198xxxxxxxx`");
      }
      if (list.includes(targetNum)) {
        return message.send(`ℹ️ ${targetNum} is already a sudo user.`);
      }
      list.push(targetNum);
      saveSudoList(botNumber, list);
      return message.send(`✅ Added *${targetNum}* to sudo list.`);
    }

    if (sub === "del" || sub === "remove" || sub === "rm") {
      if (!targetNum || targetNum.length < 8) {
        return message.send("⚠️ Usage: `.sudo del @user` or `.sudo del 9198xxxxxxxx`");
      }
      if (!list.includes(targetNum)) {
        return message.send(`ℹ️ ${targetNum} is not in the sudo list.`);
      }
      list = list.filter((n) => n !== targetNum);
      saveSudoList(botNumber, list);
      return message.send(`🗑️ Removed *${targetNum}* from sudo list.`);
    }

    return message.send(
      `⚙️ *Sudo Manager*\n\nUsage:\n• .sudo add @user / number\n• .sudo del @user / number\n• .sudo list`
    );
  } catch (err) {
    console.error("[sudo]", err);
    return message.send("❌ Failed to update sudo list.");
  }
});
