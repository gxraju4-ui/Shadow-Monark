// plugins/prefixset.js
import { Module } from "../lib/plugins.js";
import { db } from "../lib/client.js";
import config from "../config.js";

function resolveBotNumber(conn) {
  if (!conn) return null;
  const raw =
    conn.user?.id ||
    conn.id ||
    conn.user ||
    null;
  if (!raw) return null;
  return String(raw).split("@")[0].split(":")[0].replace(/[^0-9]/g, "") || null;
}

Module({
  command: "prefixset",
  package: "owner",
  description: "Change bot command prefix (owner only)",
  aliases: ["setprefix", "prefix"],
})(async (message, match) => {
  try {
    if (!(message.isFromMe || message.isfromMe)) {
      return message.send("_Only bot owner can use this command._");
    }

    const botNumber = resolveBotNumber(message.conn);
    if (!botNumber) return message.send("❌ Bot number not found.");

    const raw = (match || "").trim();

    // Show current prefix
    if (!raw) {
      const custom = db.get(botNumber, "bot_prefix", null);
      const current = custom && String(custom).length > 0 ? String(custom) : (config.prefix || ".");
      return message.send(
        `⚙️ *Current Prefix:* \`${current}\`\n\n` +
        `Usage:\n` +
        `• .prefixset <newprefix>  — set new prefix\n` +
        `• .prefixset reset        — reset to default (.)\n\n` +
        `Example: .prefixset !`
      );
    }

    const lower = raw.toLowerCase();

    if (lower === "reset" || lower === "default") {
      db.setHot(botNumber, "bot_prefix", null);
      try { db.delHot?.(botNumber, "bot_prefix"); } catch {}
      return message.send(`✅ Prefix reset to default: \`${config.prefix || "."}\``);
    }

    // Validate prefix: 1-3 chars, no spaces
    if (raw.length > 3) {
      return message.send("❌ Prefix max 3 characters allowed.");
    }
    if (/\s/.test(raw)) {
      return message.send("❌ Prefix cannot contain spaces.");
    }

    db.setHot(botNumber, "bot_prefix", raw);
    return message.send(
      `✅ *Prefix updated successfully!*\n\n` +
      `New prefix: \`${raw}\`\n` +
      `Example: ${raw}menu`
    );
  } catch (err) {
    console.error("[prefixset]", err);
    return message.send("❌ Failed to set prefix.");
  }
});
