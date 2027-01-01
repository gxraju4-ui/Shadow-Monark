/**
 * Minimal WebSocket relay client for multi-panel session distribution.
 * Safe: never crashes the process on connection failure.
 */
import { EventEmitter } from "events";

let WebSocket = null;
try {
  const mod = await import("ws");
  WebSocket = mod.default || mod.WebSocket || mod;
} catch {
  console.warn("[relayClient] 'ws' package not installed — relay disabled");
}

export default class RelayClient extends EventEmitter {
  constructor({ url, role = "MASTER", workerId = null } = {}) {
    super();
    this.url = url;
    this.role = role;
    this.workerId = workerId || `worker_${Date.now()}`;
    this.ws = null;
    this._reconnectTimer = null;
    this._closed = false;
    this._failCount = 0;
    this._maxFails = 20; // stop reconnecting after many failures

    // Prevent unhandled 'error' from crashing Node
    this.on("error", (err) => {
      console.warn("[relay] connection error:", err?.message || err);
    });

    if (url && WebSocket) this.connect();
    else if (url && !WebSocket) {
      console.warn("[relay] RELAY_URL set but 'ws' module missing — skipping relay");
    }
  }

  connect() {
    if (this._closed || !this.url || !WebSocket) return;
    if (this._failCount >= this._maxFails) {
      console.warn("[relay] too many failures — giving up reconnect");
      return;
    }

    try {
      this.ws = new WebSocket(this.url);

      this.ws.on("open", () => {
        this._failCount = 0;
        this.emit("open");
        this.send({ type: "HELLO", role: this.role, workerId: this.workerId });
      });

      this.ws.on("message", (raw) => {
        try {
          const data = JSON.parse(String(raw));
          this.emit("message", data);
        } catch {
          /* ignore non-json */
        }
      });

      this.ws.on("close", () => {
        this.emit("close");
        this._scheduleReconnect();
      });

      this.ws.on("error", (err) => {
        this._failCount++;
        // Emit for listeners, but we already have a default handler so process won't crash
        this.emit("error", err);
        try {
          this.ws?.terminate?.();
          this.ws?.close?.();
        } catch {
          /* ignore */
        }
      });
    } catch (err) {
      this._failCount++;
      console.warn("[relayClient] connect error:", err?.message || err);
      this._scheduleReconnect();
    }
  }

  _scheduleReconnect() {
    if (this._closed || this._reconnectTimer) return;
    if (this._failCount >= this._maxFails) return;
    // backoff: 5s, then up to 60s
    const delay = Math.min(5000 * Math.max(1, this._failCount), 60_000);
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      this.connect();
    }, delay);
    if (this._reconnectTimer.unref) this._reconnectTimer.unref();
  }

  send(data) {
    try {
      if (this.ws && this.ws.readyState === 1 /* OPEN */) {
        this.ws.send(JSON.stringify(data));
        return true;
      }
    } catch (e) {
      console.warn("[relayClient] send error:", e?.message);
    }
    return false;
  }

  sendToWorker(workerId, data) {
    return this.send({ ...data, targetWorker: workerId });
  }

  close() {
    this._closed = true;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    try {
      this.ws?.close?.();
    } catch {
      /* ignore */
    }
  }
}
