import axios from "axios";

const encode = encodeURIComponent;
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36";

// Provider routes copied from DevilXmdMain's YouTube downloader.
const PROVIDERS = {
  audio: (url) => [
    { name: "deline", url: `https://api.deline.web.id/downloader/ytmp3?url=${encode(url)}` },
    { name: "kirax", url: `https://kiraxmd-api.vercel.app/api/play?query=${encode(url)}` },
    { name: "xeno", url: `https://xenoytdl-2.vercel.app/api/youtube?url=${encode(url)}` },
    { name: "jerry", url: `https://jerrycoder.oggyapi.workers.dev/down/ytmp3-v1?url=${encode(url)}` },
    { name: "siputzx", url: `https://api.siputzx.my.id/api/d/ytmp3?url=${encode(url)}` },
    { name: "elite", url: `https://eliteprotech-apis.zone.id/ytdown?format=mp3&url=${encode(url)}` },
  ],
  video: (url) => [
    { name: "xeno", url: `https://xenoytdl-2.vercel.app/api/youtube?url=${encode(url)}` },
    { name: "jerry", url: `https://jerrycoder.oggyapi.workers.dev/down/ytmp4-v1?url=${encode(url)}` },
    { name: "siputzx", url: `https://api.siputzx.my.id/api/d/ytmp4?url=${encode(url)}` },
    { name: "elite", url: `https://eliteprotech-apis.zone.id/ytdown?format=mp4&url=${encode(url)}` },
  ],
};

function findDownloadUrl(value, depth = 0) {
  if (!value || depth > 6) return null;
  if (typeof value === "string") return /^https?:\/\//i.test(value) ? value : null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findDownloadUrl(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value !== "object") return null;
  for (const key of ["mp3", "mp4", "audio", "video", "dl", "dlink", "download_url", "downloadUrl", "download", "url", "link", "file", "result", "data"]) {
    const found = findDownloadUrl(value[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function isMp4(buffer) {
  return buffer.length > 12 && buffer.subarray(4, 8).toString("latin1") === "ftyp";
}

function getVideoId(input) {
  return String(input || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/))([\w-]{11})/i)?.[1] || null;
}

async function convertWithYtmp3Wtf(videoUrl, type) {
  const page = type === "audio" ? "button" : "vidbutton";
  const endpoint = type === "audio" ? "convert" : "vidconvert";
  const headers = { "User-Agent": USER_AGENT };
  const pageResponse = await axios.get(`https://v2.ytmp3.wtf/${page}/?url=${encode(videoUrl)}`, {
    headers, timeout: 25_000,
  });
  const html = String(pageResponse.data || "");
  const cookies = (pageResponse.headers["set-cookie"] || []).join("; ");
  const session = cookies.match(/PHPSESSID=([^;]+)/i)?.[1];
  const tokenId = html.match(/'token_id':\s*'([^']+)'/)?.[1];
  const tokenValidTo = html.match(/'token_validto':\s*'([^']+)'/)?.[1];
  if (!session || !tokenId || !tokenValidTo) throw new Error("ytmp3.wtf did not provide conversion tokens");
  const cookie = `PHPSESSID=${session}`;
  const form = new URLSearchParams({ url: videoUrl, convert: "gogogo", token_id: tokenId, token_validto: tokenValidTo });
  const started = await axios.post(`https://v2.ytmp3.wtf/${endpoint}/`, form.toString(), {
    headers: { ...headers, Cookie: cookie, "Content-Type": "application/x-www-form-urlencoded" },
    timeout: 30_000,
  });
  const jobId = started.data?.jobid;
  if (!jobId) throw new Error("ytmp3.wtf returned no conversion job");
  for (let i = 0; i < 12; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const status = await axios.get(`https://v2.ytmp3.wtf/${endpoint}/?jobid=${encode(jobId)}&time=${Date.now()}`, {
      headers: { ...headers, Cookie: cookie }, timeout: 20_000,
    });
    if (status.data?.ready && status.data?.dlurl) return { url: status.data.dlurl };
  }
  throw new Error("ytmp3.wtf conversion timed out");
}

async function convertWithConvert1s(videoUrl, type) {
  const videoId = getVideoId(videoUrl);
  if (!videoId) throw new Error("Could not parse YouTube video ID");
  const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
    Referer: "https://ytmp3.gg/",
    Origin: "https://ytmp3.gg",
  };
  const started = await axios.post(
    "https://ytdl.convert1s.com/api/v2/download",
    { url: cleanUrl, output: type === "audio"
      ? { type: "audio", format: "mp3", quality: "128kbps" }
      : { type: "video", format: "mp4", quality: "360p" } },
    { headers, timeout: 30_000 },
  );
  const statusUrl = started.data?.statusUrl;
  if (!statusUrl) throw new Error("convert1s returned no status URL");
  for (let i = 0; i < 40; i++) {
    const status = await axios.get(statusUrl, { headers, timeout: 15_000 });
    if (status.data?.status === "completed" && status.data?.downloadUrl) {
      return { url: status.data.downloadUrl, title: started.data?.title };
    }
    if (status.data?.status === "error") {
      throw new Error(status.data?.message || "convert1s conversion failed");
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error("convert1s conversion timed out");
}

export async function getYoutubeMedia(videoUrl, type) {
  const failures = [];
  const providers = PROVIDERS[type]?.(videoUrl) || [];
  for (const provider of providers) {
    try {
      const response = await axios.get(provider.url, {
        timeout: 40_000,
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        validateStatus: (status) => status >= 200 && status < 400,
      });
      const downloadUrl = findDownloadUrl(response.data);
      if (!downloadUrl) {
        failures.push(`${provider.name}: no download link`);
        continue;
      }

      const media = await axios.get(downloadUrl, {
        responseType: "arraybuffer",
        timeout: 120_000,
        maxRedirects: 10,
        maxContentLength: type === "video" ? 120 * 1024 * 1024 : 80 * 1024 * 1024,
        headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
        validateStatus: (status) => status >= 200 && status < 300,
      });
      const buffer = Buffer.from(media.data);
      const contentType = String(media.headers["content-type"] || "").toLowerCase();
      if (buffer.length < 10_000 || /text\/|json|html/.test(contentType)) {
        failures.push(`${provider.name}: response was not media`);
        continue;
      }
      if (type === "video" && !isMp4(buffer)) {
        failures.push(`${provider.name}: response was not MP4`);
        continue;
      }
      return { buffer, provider: provider.name };
    } catch (error) {
      failures.push(`${provider.name}: ${error.response?.status || error.code || error.message}`);
      console.warn(`[youtube ${type}] ${provider.name} failed:`, error.message);
    }
  }
  try {
    const converted = await convertWithYtmp3Wtf(videoUrl, type);
    const media = await axios.get(converted.url, {
      responseType: "arraybuffer", timeout: 120_000, maxRedirects: 10,
      maxContentLength: type === "video" ? 120 * 1024 * 1024 : 80 * 1024 * 1024,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
      validateStatus: (status) => status >= 200 && status < 300,
    });
    const buffer = Buffer.from(media.data);
    const contentType = String(media.headers["content-type"] || "").toLowerCase();
    if (buffer.length < 10_000 || /text\/|json|html/.test(contentType)) throw new Error("ytmp3.wtf response was not media");
    if (type === "video" && !isMp4(buffer)) throw new Error("ytmp3.wtf response was not MP4");
    return { buffer, provider: "ytmp3.wtf" };
  } catch (error) {
    failures.push(`ytmp3.wtf: ${error.response?.status || error.code || error.message}`);
    console.warn(`[youtube ${type}] ytmp3.wtf fallback failed:`, error.message);
  }
  try {
    const converted = await convertWithConvert1s(videoUrl, type);
    const media = await axios.get(converted.url, {
      responseType: "arraybuffer", timeout: 120_000, maxRedirects: 10,
      maxContentLength: type === "video" ? 120 * 1024 * 1024 : 80 * 1024 * 1024,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
      validateStatus: (status) => status >= 200 && status < 300,
    });
    const buffer = Buffer.from(media.data);
    const contentType = String(media.headers["content-type"] || "").toLowerCase();
    if (buffer.length < 10_000 || /text\/|json|html/.test(contentType)) {
      throw new Error("convert1s response was not media");
    }
    if (type === "video" && !isMp4(buffer)) throw new Error("convert1s response was not MP4");
    return { buffer, provider: "convert1s", title: converted.title };
  } catch (error) {
    failures.push(`convert1s: ${error.response?.status || error.code || error.message}`);
    console.warn(`[youtube ${type}] convert1s fallback failed:`, error.message);
  }
  throw new Error(`${type === "audio" ? "Audio" : "Video"} download failed (${failures.join("; ")})`);
}

// Backward-compatible exports used by existing song/play plugins.
export async function getAudio(videoUrl) {
  return getYoutubeMedia(videoUrl, "audio");
}

export async function getVideo(videoUrl) {
  return getYoutubeMedia(videoUrl, "video");
}