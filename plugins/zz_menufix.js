// plugins/zz_menufix.js
// Loaded LAST (zz_ prefix) so every other plugin is already registered.
//
// Why this file exists:
//  The .menu lists many command names that were never registered
//  (e.g. .setprefix, .public, .instagram, .facebook, .groupid ...).
//  The real commands had other names (prefixset, mode, insta, fb, gjid ...),
//  so typing the menu name did nothing.
//  1) Section A maps every menu name to the already-existing command.
//  2) Section B implements the menu commands that did not exist at all.

import axios from "axios";
import sharp from "sharp";
import yts from "yt-search";
import { Module, commands } from "../lib/plugins.js";
import { db } from "../lib/client.js";

// ───────────────────────── helpers ─────────────────────────
const UA = { "User-Agent": "Mozilla/5.0" };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const botNum = (conn) =>
  String(conn?.user?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const num = (jid) => String(jid || "").split("@")[0].split(":")[0];
const targetJid = (m, match) =>
  m.quoted?.participant ||
  m.quoted?.sender ||
  m.mentions?.[0] ||
  (match && /\d{6,}/.test(match)
    ? match.replace(/\D/g, "") + "@s.whatsapp.net"
    : null);
async function fetchBuf(url) {
  const r = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 60000,
    headers: UA,
  });
  return Buffer.from(r.data);
}
async function imageFromMsg(m) {
  // image in the message itself, or in the quoted message
  if (m.type === "imageMessage") return await m.download();
  if (m.quoted && /image|sticker/i.test(m.quoted.type || ""))
    return await m.quoted.download();
  return null;
}
const ownerOnly = (m) => m.isfromMe || m.isSudo;

// ───────────────────────── A) aliases ─────────────────────────
// menu name  ->  command that already exists
const ALIAS = {
  setprefix: "prefixset",
  gstatus2: "gstatus",
  allgroupstatus: "gstatus",
  instagram: "insta",
  facebook: "fb",
  antigm: "antigroupmention",
  autostoryview: "autostatus",
  userinfo: "whois",
  ai: "gpt",
  chatbot: "gpt",
  ss: "ssweb",
  simage: "toimage",
};
for (const [alias, real] of Object.entries(ALIAS)) {
  const p = commands.get(real);
  if (p && !commands.has(alias)) commands.set(alias, p);
  else if (!p) console.warn(`[menufix] alias target missing: ${real}`);
}

// ───────────────────────── B) new commands ─────────────────────────

// ── .groupid ──
Module({ command: "groupid", package: "main", description: "Get this group's JID" })(
  async (m) => {
    if (!m.isGroup) return m.send("❌ Use this command inside a group.");
    return m.send(`🆔 *Group ID:*\n\`\`\`${m.from}\`\`\``);
  }
);

// ── .public / .private (bot mode, same key as .mode) ──
for (const [name, value] of [["public", true], ["private", false]]) {
  Module({
    command: name,
    package: "owner",
    description: `Set bot mode to ${name}`,
  })(async (m) => {
    if (!ownerOnly(m)) return m.send("❌ Owner only.");
    const n = botNum(m.conn);
    if (!n) return m.send("❌ Bot number not found.");
    db.setHot(n, "mode", value);
    return m.send(`✅ *Bot mode set to* \`${name.toUpperCase()}\``);
  });
}

// ── .bot / .botlink ──
Module({ command: "bot", package: "main", description: "Bot info" })(async (m) => {
  const up = process.uptime();
  return m.send(
    `🤖 *乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ 𝓑𝐎т*\n\n` +
      `• Number: ${botNum(m.conn)}\n` +
      `• Uptime: ${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m\n` +
      `• Commands: ${commands.size}`
  );
});
Module({ command: "botlink", package: "main", description: "Bot channel link" })(
  async (m) =>
    m.send("🔗 https://whatsapp.com/channel/0029VbDDd61AYlUMdiIQJQ3X")
);

// ── .dp / .boydp / .groupdp ──
Module({ command: "dp", package: "tools", description: "Get profile picture" })(
  async (m, match) => {
    const jid = targetJid(m, match) || m.sender;
    const url = await m.conn.profilePictureUrl(jid, "image").catch(() => null);
    if (!url) return m.send("ℹ️ No profile picture found.");
    return m.conn.sendMessage(
      m.from,
      { image: { url }, caption: `📷 @${num(jid)}`, mentions: [jid] },
      { quoted: m.raw }
    );
  }
);
Module({ command: "boydp", package: "tools", description: "Random boy DP" })(
  async (m) => {
    try {
      const buf = await fetchBuf(
        `https://avatar.iran.liara.run/public/boy?username=${Date.now()}`
      );
      const png = await sharp(buf).png().toBuffer();
      return m.send({ image: png, caption: "✌️ Boy DP" });
    } catch {
      return m.send("⚠️ Could not fetch a DP right now.");
    }
  }
);
Module({ command: "groupdp", package: "group", description: "Get group picture" })(
  async (m) => {
    if (!m.isGroup) return m.send("❌ Use this command inside a group.");
    const url = await m.conn.profilePictureUrl(m.from, "image").catch(() => null);
    if (!url) return m.send("ℹ️ This group has no picture.");
    return m.send({ image: { url }, caption: "🖼️ Group DP" });
  }
);

// ── YouTube audio helpers: .ytmp3 / .play2 / .song2 ──
async function ytAudio(m, query, asDocument) {
  if (!query) return m.send("*Enter a song name or YouTube URL*");
  await m.react("🔍");
  let video;
  const isUrl = /(youtube\.com|youtu\.be)\//i.test(query);
  const s = await yts(isUrl ? query : query);
  video = s.videos?.[0];
  if (!video) return m.send("❌ Song not found.");
  await m.react("⬇️");
  const { data } = await axios.get(
    `http://rabbitapi.zone.id/api/song?url=${encodeURIComponent(
      isUrl ? query : video.url
    )}`,
    { timeout: 60000, headers: { Accept: "application/json", ...UA } }
  );
  const r = data?.result || data?.data || data;
  let url = r?.audio || r?.mp3 || r?.url || r?.download || r?.downloadUrl;
  if (url && typeof url === "object") url = url.url || url.link;
  if (!url) return m.send("⚠️ Download server unavailable, try again later.");
  const title = String(r?.title || video.title).replace(/[\\/:*?"<>|]/g, "_");
  if (asDocument)
    await m.conn.sendMessage(
      m.from,
      { document: { url }, mimetype: "audio/mpeg", fileName: `${title}.mp3` },
      { quoted: m.raw }
    );
  else
    await m.send({ audio: { url }, mimetype: "audio/mpeg", fileName: `${title}.mp3` });
  await m.react("✅");
}
for (const [name, doc] of [["ytmp3", false], ["play2", true], ["song2", true]]) {
  Module({ command: name, package: "youtube", description: `Audio download (${name})` })(
    async (m, match) => {
      try {
        await ytAudio(m, (match || "").trim(), doc);
      } catch (e) {
        console.error(`[${name}]`, e?.message);
        await m.send("⚠️ Download failed, try again later.");
      }
    }
  );
}

// ── .translate ──
Module({
  command: "translate",
  aliases: ["tr"],
  package: "utility",
  description: "Translate text: .translate <lang> <text> (or reply)",
})(async (m, match) => {
  try {
    const parts = (match || "").trim().split(/\s+/);
    let lang = "en";
    if (/^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(parts[0] || "")) lang = parts.shift();
    const text = parts.join(" ") || m.quoted?.body;
    if (!text) return m.send("*Usage:* .translate <lang> <text>\nExample: .translate bn hello");
    const { data } = await axios.get("https://translate.googleapis.com/translate_a/single", {
      params: { client: "gtx", sl: "auto", tl: lang, dt: "t", q: text },
      timeout: 20000,
      headers: UA,
    });
    const out = (data?.[0] || []).map((x) => x[0]).join("");
    return m.send(`🌐 *Translation (${lang})*\n\n${out}`);
  } catch {
    return m.send("⚠️ Translation failed.");
  }
});

// ── .imagine / .gptimage (AI image) ──
Module({ command: "imagine", aliases: ["gptimage"], package: "ai", description: "Generate an AI image" })(
  async (m, match) => {
    if (!match) return m.send("*Usage:* .imagine a cat in space");
    try {
      await m.react("🎨");
      const buf = await fetchBuf(
        `https://image.pollinations.ai/prompt/${encodeURIComponent(
          match
        )}?width=1024&height=1024&nologo=true&seed=${Date.now() % 100000}`
      );
      return m.send({ image: buf, caption: `🎨 ${match}` });
    } catch {
      return m.send("⚠️ Image generation failed, try again later.");
    }
  }
);

// ── .attp (animated-style text sticker, rendered locally) ──
Module({ command: "attp", package: "ai", description: "Text to sticker" })(
  async (m, match) => {
    if (!match) return m.send("*Usage:* .attp hello");
    try {
      const esc = match
        .slice(0, 60)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const colors = ["#ff2d55", "#ff9500", "#ffcc00", "#34c759", "#5ac8fa", "#af52de"];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
        <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
          font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold"
          font-size="${esc.length > 12 ? 56 : 96}" fill="${pick(colors)}"
          stroke="#000" stroke-width="3">${esc}</text></svg>`;
      const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
      return m.conn.sendMessage(m.from, { sticker: webp }, { quoted: m.raw });
    } catch {
      return m.send("⚠️ Could not create sticker.");
    }
  }
);

// ── .emojimix 😎+🥰 ──
Module({ command: "emojimix", package: "ai", description: "Mix two emojis" })(
  async (m, match) => {
    try {
      const [a, b] = (match || "").split("+").map((x) => x.trim());
      if (!a || !b) return m.send("*Usage:* .emojimix 😎+🥰");
      const { data } = await axios.get("https://tenor.googleapis.com/v2/featured", {
        params: {
          key: "AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ",
          contentfilter: "high",
          media_filter: "png_transparent",
          component: "proactive",
          collection: "emoji_kitchen_v5",
          q: `${a}_${b}`,
        },
        timeout: 20000,
      });
      const url = data?.results?.[0]?.media_formats?.png_transparent?.url;
      if (!url) return m.send("❌ This emoji combination is not available.");
      const webp = await sharp(await fetchBuf(url)).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
      return m.conn.sendMessage(m.from, { sticker: webp }, { quoted: m.raw });
    } catch {
      return m.send("⚠️ Emojimix failed.");
    }
  }
);

// ── .blur (reply to / send an image) ──
Module({ command: "blur", package: "ai", description: "Blur an image" })(async (m) => {
  try {
    const buf = await imageFromMsg(m);
    if (!buf) return m.send("*Reply to an image with* .blur");
    const out = await sharp(buf).blur(12).jpeg().toBuffer();
    return m.send({ image: out, caption: "🌫️ Blurred" });
  } catch {
    return m.send("⚠️ Blur failed.");
  }
});

// ── .wasted @user ──
Module({ command: "wasted", package: "ai", description: "GTA wasted effect" })(
  async (m, match) => {
    try {
      let buf = await imageFromMsg(m);
      if (!buf) {
        const jid = targetJid(m, match) || m.sender;
        const url = await m.conn.profilePictureUrl(jid, "image").catch(() => null);
        if (!url) return m.send("ℹ️ No picture found for that user.");
        buf = await fetchBuf(url);
      }
      const base = await sharp(buf).resize(600, 600, { fit: "cover" }).grayscale().modulate({ brightness: 0.8 }).toBuffer();
      const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
        <rect x="0" y="240" width="600" height="120" fill="rgba(0,0,0,0.65)"/>
        <text x="300" y="320" text-anchor="middle" font-family="DejaVu Sans, Arial" font-weight="bold" font-size="84" fill="#c8102e">WASTED</text></svg>`);
      const out = await sharp(base).composite([{ input: overlay }]).jpeg().toBuffer();
      return m.send({ image: out, caption: "💀 Wasted" });
    } catch {
      return m.send("⚠️ Wasted effect failed.");
    }
  }
);

// ── Text-maker styles (AI-rendered, text quality varies) ──
const STYLES = {
  neon: "glowing neon sign",
  matrix: "green matrix digital rain",
  glitch: "cyberpunk glitch effect",
  hacker: "hacker terminal green code",
  fire: "burning flames",
  ice: "frozen ice crystal",
  purple: "purple galaxy glow",
  thunder: "electric lightning thunder",
  blackpink: "pink and black glossy",
  metallic: "shiny chrome metallic 3d",
  devil: "red devil horns hellfire",
  arena: "arena of valor gaming logo",
  light: "bright golden light rays",
  snow: "snowy winter frost",
  sand: "text written in beach sand",
  leaves: "made of green leaves nature",
  impressive: "impressive 3d cinematic gold",
};
for (const [name, style] of Object.entries(STYLES)) {
  Module({ command: name, package: "textmaker", description: `${name} text effect` })(
    async (m, match) => {
      if (!match) return m.send(`*Usage:* .${name} <text>`);
      try {
        await m.react("✨");
        const prompt = `logo text that says "${match}", ${style}, centered, dark background, high quality`;
        const buf = await fetchBuf(
          `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=512&nologo=true`
        );
        return m.send({ image: buf, caption: `✨ ${name}` });
      } catch {
        return m.send("⚠️ Text effect failed, try again later.");
      }
    }
  );
}

// ── Wallpapers / images ──
async function wallhaven(m, q, opts = {}) {
  if (!q) return m.send("*Enter a search word*");
  try {
    const { data } = await axios.get("https://wallhaven.cc/api/v1/search", {
      params: { q, purity: "100", sorting: "random", ...opts },
      timeout: 20000,
      headers: UA,
    });
    const item = data?.data?.[0];
    if (!item) return m.send("❌ Nothing found.");
    return m.send({ image: { url: item.path }, caption: `🖼️ ${q}` });
  } catch {
    return m.send("⚠️ Image search failed.");
  }
}
Module({ command: "4kwallpaper", package: "wallpaper", description: "4K wallpaper" })(
  (m, q) => wallhaven(m, q, { atleast: "3840x2160" })
);
Module({ command: "wallpaper", package: "wallpaper", description: "Wallpaper" })((m, q) =>
  wallhaven(m, q)
);
Module({ command: "animewallpaper", package: "wallpaper", description: "Anime wallpaper" })(
  (m, q) => wallhaven(m, q || "anime", { categories: "010" })
);
Module({ command: "imgsearch", package: "wallpaper", description: "Image search" })(
  (m, q) => wallhaven(m, q)
);

// ── Anime zone (waifu.pics / nekos) ──
for (const [name, ep] of [["waifu", "waifu"], ["neko", "neko"]]) {
  Module({ command: name, package: "anime", description: `Random ${name}` })(async (m) => {
    try {
      const { data } = await axios.get(`https://api.waifu.pics/sfw/${ep}`, { timeout: 20000 });
      return m.send({ image: { url: data.url }, caption: `🌸 ${name}` });
    } catch {
      return m.send("⚠️ Could not fetch image.");
    }
  });
}
Module({ command: "megumin", package: "anime", description: "Random megumin" })(async (m) => {
  try {
    const { data } = await axios.get("https://api.waifu.pics/sfw/megumin", { timeout: 20000 });
    return m.send({ image: { url: data.url }, caption: "🔥 megumin" });
  } catch {
    return m.send("⚠️ Could not fetch image.");
  }
});
Module({ command: "konachan", package: "anime", description: "Random konachan image" })(
  async (m, q) => {
    try {
      const { data } = await axios.get("https://konachan.net/post.json", {
        params: { limit: 20, tags: `${q || "rating:safe"} rating:safe` },
        timeout: 20000,
        headers: UA,
      });
      const item = pick(data || []);
      if (!item?.file_url) return m.send("❌ Nothing found.");
      return m.send({ image: { url: item.file_url }, caption: "🖼️ konachan" });
    } catch {
      return m.send("⚠️ Could not fetch image.");
    }
  }
);

// ── Fun & games (all offline, no API needed) ──
const rate = (a) => [...String(a)].reduce((s, c) => s + c.charCodeAt(0), 0) % 101;

Module({ command: "ship", package: "fun", description: "Ship two people" })(async (m, match) => {
  const a = m.mentions?.[0] || m.sender;
  const b = m.mentions?.[1] || m.quoted?.sender || "";
  const names = b ? [a, b] : (match || "").split(/[+&,]| and /i).map((x) => x.trim());
  if (!b && names.length < 2) return m.send("*Usage:* .ship @user1 @user2");
  const p = rate(names.map(num).join("+"));
  return m.send({
    text: `💕 *Ship*\n\n${names.map((n) => (n.includes("@") ? "@" + num(n) : n)).join(" ❤️ ")}\n\n*Match:* ${p}%`,
    mentions: names.filter((n) => n.includes("@")),
  });
});
Module({ command: "love", package: "fun", description: "Love calculator" })(async (m, match) => {
  const who = m.mentions?.[0] || m.quoted?.sender || match;
  if (!who) return m.send("*Usage:* .love @user");
  return m.send({
    text: `💖 Love between you and ${who.includes("@") ? "@" + num(who) : who}: *${rate(num(m.sender) + num(who))}%*`,
    mentions: who.includes("@") ? [who] : [],
  });
});
const TRUTHS = ["What's your biggest fear?", "Who was your first crush?", "What's the most embarrassing thing you've done?", "What's a secret you've never told anyone?", "What's the last lie you told?", "Who in this chat do you like the most?"];
const DARES = ["Send a voice note singing a song.", "Change your WhatsApp status to 'I love this bot' for 1 hour.", "Send the 7th photo in your gallery.", "Text your best friend 'I miss you' right now.", "Speak only in emojis for 10 minutes."];
Module({ command: "truth", package: "fun", description: "Truth question" })((m) => m.send(`❓ *Truth:* ${pick(TRUTHS)}`));
Module({ command: "dare", package: "fun", description: "Dare" })((m) => m.send(`🔥 *Dare:* ${pick(DARES)}`));
Module({ command: "8ball", package: "fun", description: "Magic 8 ball" })((m, q) => {
  if (!q) return m.send("*Usage:* .8ball will I win?");
  return m.send(`🎱 ${pick(["Yes.", "No.", "Definitely!", "Maybe.", "Ask again later.", "Very doubtful.", "It is certain.", "Don't count on it."])}`);
});
Module({ command: "joke", package: "fun", description: "Random joke" })(async (m) => {
  try {
    const { data } = await axios.get("https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,religious,political,racist,sexist,explicit&type=single", { timeout: 15000 });
    return m.send(`😂 ${data.joke}`);
  } catch {
    return m.send(`😂 ${pick(["Why do programmers prefer dark mode? Because light attracts bugs.", "I told my computer I needed a break, and now it won't stop sending me vacation ads."])}`);
  }
});
Module({ command: "meme", package: "fun", description: "Random meme" })(async (m) => {
  try {
    const { data } = await axios.get("https://meme-api.com/gimme", { timeout: 15000 });
    return m.send({ image: { url: data.url }, caption: data.title });
  } catch {
    return m.send("⚠️ Could not fetch a meme.");
  }
});
Module({ command: "memesearch", package: "fun", description: "Search memes" })((m, q) =>
  wallhaven(m, `${q || ""} meme`.trim())
);
const QUIZ = [
  ["Capital of France?", ["paris"]], ["2 + 2 x 3 = ?", ["8"]], ["Largest planet in our solar system?", ["jupiter"]],
  ["How many continents are there?", ["7", "seven"]], ["Chemical symbol for water?", ["h2o"]], ["Fastest land animal?", ["cheetah"]],
];
const quizState = new Map(); // chat -> answers[]
Module({ command: "quiz", package: "fun", description: "Quiz: .quiz then .quiz <answer>" })((m, ans) => {
  const a = (ans || "").trim().toLowerCase();
  const pending = quizState.get(m.from);
  if (a && pending) {
    quizState.delete(m.from);
    return m.send(pending.includes(a) ? "✅ Correct! 🎉" : `❌ Wrong. Answer: ${pending[0]}`);
  }
  const [q, answers] = pick(QUIZ);
  quizState.set(m.from, answers);
  return m.send(`🧠 *Quiz*\n\n${q}\n\nReply with: .quiz <your answer>`);
});
Module({ command: "dice", package: "fun", description: "Roll a dice" })((m) => m.send(`🎲 You rolled *${1 + Math.floor(Math.random() * 6)}*`));
Module({ command: "rps", package: "fun", description: "Rock paper scissors" })((m, c) => {
  const opts = ["rock", "paper", "scissors"];
  const me = (c || "").trim().toLowerCase();
  if (!opts.includes(me)) return m.send("*Usage:* .rps rock|paper|scissors");
  const bot = pick(opts);
  const win = (me === "rock" && bot === "scissors") || (me === "paper" && bot === "rock") || (me === "scissors" && bot === "paper");
  return m.send(`✊ You: ${me}\n🤖 Bot: ${bot}\n\n${me === bot ? "🤝 Draw!" : win ? "🎉 You win!" : "😎 I win!"}`);
});
Module({ command: "guess", package: "fun", description: "Guess a number 1-10" })((m, g) => {
  const n = parseInt(g, 10);
  if (!(n >= 1 && n <= 10)) return m.send("*Usage:* .guess <1-10>");
  const secret = 1 + Math.floor(Math.random() * 10);
  return m.send(n === secret ? `🔮 Correct! It was ${secret} 🎉` : `🔮 Wrong, it was ${secret}.`);
});
const FLIRT = ["Are you a magician? Because whenever I look at you, everyone else disappears.", "Do you have a map? I keep getting lost in your eyes.", "Is your name Google? Because you have everything I'm searching for."];
const COMPLIMENT = ["You light up every room you enter ✨", "You have a great sense of humor 😄", "You're stronger than you think 💪", "Your kindness makes the world better 🌷"];
const INSULT = ["You're as sharp as a marble 😂", "If brains were dynamite you couldn't blow your nose 🤭", "You bring everyone so much joy... when you leave 😜"];
Module({ command: "flirt", package: "fun", description: "Flirty line" })((m) => m.send(`😘 ${pick(FLIRT)}`));
Module({ command: "complimentry", package: "fun", description: "Compliment", aliases: ["compliment"] })((m) => m.send(`🥰 ${pick(COMPLIMENT)}`));
Module({ command: "insult", package: "fun", description: "Playful roast" })((m) => m.send(`😈 ${pick(INSULT)}`));
Module({ command: "gayrate", package: "fun", description: "Fun rating" })((m) => {
  const who = m.mentions?.[0] || m.quoted?.sender || m.sender;
  return m.send({ text: `🌈 @${num(who)} is *${rate("g" + num(who))}%* (just for fun)`, mentions: [who] });
});
Module({ command: "hacklove", package: "fun", description: "Fake love hack (joke)" })(async (m) => {
  const sent = await m.send("💘 Hacking love...");
  for (const s of ["▰▱▱▱▱ 20%", "▰▰▱▱▱ 40%", "▰▰▰▱▱ 60%", "▰▰▰▰▱ 80%", "▰▰▰▰▰ 100%"]) {
    await new Promise((r) => setTimeout(r, 700));
    await m.send(`💘 Hacking love...\n${s}`, { edit: sent.key });
  }
  await m.send("❤️‍🔥 Love hacked successfully! (just a joke 😄)", { edit: sent.key });
});

// ── .anime <reaction> — keep Anilist search, add menu reaction subcommands ──
const ANIME_REACT = { nom: "nom", poke: "poke", cry: "cry", kiss: "kiss", hug: "hug", pat: "pat", wink: "wink", "face-palm": "facepalm" };
const animePlugin = commands.get("anime");
Module({ command: "anime", package: "anime", description: "Anime info / reaction stickers" })(
  async (m, match) => {
    const first = (match || "").trim().toLowerCase().split(/\s+/)[0];
    if (first === "quote") {
      try {
        const { data } = await axios.get("https://api.animechan.io/v1/quotes/random", { timeout: 15000 });
        const q = data?.data;
        return m.send(`💬 "${q.content}"\n\n— ${q.character?.name} (${q.anime?.name})`);
      } catch {
        return m.send("⚠️ Could not fetch a quote.");
      }
    }
    if (ANIME_REACT[first]) {
      try {
        const { data } = await axios.get(`https://api.waifu.pics/sfw/${ANIME_REACT[first]}`, { timeout: 20000 });
        const buf = await fetchBuf(data.url);
        const webp = await sharp(buf, { animated: true }).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
        return m.conn.sendMessage(m.from, { sticker: webp }, { quoted: m.raw });
      } catch {
        return m.send("⚠️ Could not fetch animation.");
      }
    }
    // fall back to the original Anilist search
    return animePlugin ? animePlugin.exec(m, match) : m.send("usage: anime <name>");
  }
);

// ── .gif <search> ──
Module({ command: "gif", package: "ai", description: "Search a GIF" })(async (m, q) => {
  if (!q) return m.send("*Usage:* .gif funny cat");
  try {
    const { data } = await axios.get("https://tenor.googleapis.com/v2/search", {
      params: { key: "AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ", q, limit: 8, media_filter: "mp4", contentfilter: "high" },
      timeout: 20000,
    });
    const url = pick(data?.results || [])?.media_formats?.mp4?.url;
    if (!url) return m.send("❌ No GIF found.");
    return m.conn.sendMessage(m.from, { video: { url }, gifPlayback: true, caption: `🎞️ ${q}` }, { quoted: m.raw });
  } catch {
    return m.send("⚠️ GIF search failed.");
  }
});

// ── Commands that need a paid/private API key: answer clearly instead of staying silent ──
for (const [name, why] of [
  ["removebg", "needs a remove.bg API key"],
  ["sora", "needs a video-generation API"],
  ["pies", "needs an image source API"],
]) {
  Module({ command: name, package: "ai", description: `${name} (not configured)` })((m) =>
    m.send(`⚠️ *.${name}* is not configured yet — it ${why}. Add an API key/endpoint in plugins/zz_menufix.js to enable it.`)
  );
}
