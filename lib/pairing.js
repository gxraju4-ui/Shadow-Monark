// lib/pairing.js — reliable WhatsApp pairing-code generator
//
// Why the old flow failed:
//  1. It waited for the "connected" event before asking for a code. A number
//     that is not linked yet NEVER reaches "open", so it always sat through the
//     full timeout and then asked for the code on a half-dead socket.
//  2. A failed earlier attempt left creds.json with `me` set but
//     `registered:false`. The next socket then tried to LOG IN instead of
//     REGISTER, WhatsApp answered 401, and SessionManager deleted the session.
//  3. Only ONE attempt was made, so any short network hiccup = "PAIR FAILED".
//
// This helper: wipes stale half-paired creds, starts a fresh socket, waits for
// the real handshake signal (ws open + first connection.update/qr), then retries
// requestPairingCode a few times and returns the real error if it still fails.

import fs from "fs";
import path from "path";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WS_OPEN = 1;

function readCreds(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "creds.json"), "utf8"));
  } catch {
    return null;
  }
}

function waitForHandshake(manager, sid, sock, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearInterval(poll);
      manager.removeListener("qr", onQr);
      manager.removeListener("connection.update", onUpdate);
      resolve();
    };
    const onQr = (s) => s === sid && finish();
    const onUpdate = (s, u) => {
      if (s !== sid) return;
      if (u?.qr || u?.connection === "connecting") finish();
    };
    // QR event proves the noise handshake finished and WA is waiting for a link.
    manager.on("qr", onQr);
    manager.on("connection.update", onUpdate);
    // Fallback: socket already open
    const poll = setInterval(() => {
      if (sock?.ws?.readyState === WS_OPEN) setTimeout(finish, 1500);
    }, 500);
    const timer = setTimeout(finish, timeoutMs); // never block forever
  });
}

/**
 * @param {SessionManager} manager
 * @param {string} digits  phone number, digits only
 * @param {object} [opts]
 * @param {string} [opts.customCode]  optional 8-char custom pairing code
 * @returns {Promise<string>} raw pairing code
 */
export async function generatePairingCode(manager, digits, opts = {}) {
  const { customCode, handshakeTimeoutMs = 20_000, attempts = 3 } = opts;
  const authDir = path.join(process.cwd(), "sessions", digits); // same path createSocket.js uses

  // 1) Already linked? Don't touch it.
  const live = manager.sessions.get(digits)?.sock?.authState?.creds;
  const onDisk = readCreds(authDir);
  if (live?.registered || onDisk?.registered) {
    throw new Error("This number is already connected to the bot.");
  }

  // 2) Drop any half-paired leftovers so we always register from scratch.
  if (manager.sessions.has(digits)) {
    try { await manager.stop(digits); } catch {}
  }
  try { fs.rmSync(authDir, { recursive: true, force: true }); } catch {}

  // 3) Fresh socket
  let sock = await manager.start(digits);
  if (!sock) throw new Error("Socket creation failed");
  if (typeof sock.requestPairingCode !== "function") {
    throw new Error("Pairing not supported — baileys version is too old");
  }

  // 4) Wait for the real handshake (not for "connected")
  await waitForHandshake(manager, digits, sock, handshakeTimeoutMs);

  // 5) Ask for the code, retrying on transient errors
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      // the socket may have been replaced by a reconnect — always use the latest
      sock = manager.sessions.get(digits)?.sock || sock;
      if (sock?.ws?.readyState !== WS_OPEN) {
        await sleep(2000);
        sock = manager.sessions.get(digits)?.sock || sock;
      }

      let code;
      try {
        code = await sock.requestPairingCode(digits, customCode);
      } catch (e) {
        // custom code rejected? fall back to a random WhatsApp code
        if (customCode) code = await sock.requestPairingCode(digits);
        else throw e;
      }
      if (code) return code;
      throw new Error("Empty pairing code");
    } catch (e) {
      lastErr = e;
      console.warn(`[pairing:${digits}] attempt ${i}/${attempts} failed: ${e?.message || e}`);
      if (i < attempts) await sleep(2500 * i);
    }
  }
  throw lastErr || new Error("Could not get pairing code");
}
