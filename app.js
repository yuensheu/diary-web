/* =========================================================
   MyDiary — 簡約原型邏輯
   支援：深色預設亮暗切換、任意日期寫日記、搜尋統計、本機試玩 & GitHub 同步
   ========================================================= */

const STORAGE_KEYS = {
  theme: "mydiary_theme",
  ambiance: "mydiary_ambiance_v1",
  entries: "mydiary_local_entries_v1",
  summaries: "mydiary_local_summaries_v1",
  seenNotes: "mydiary_seen_notes_v1",
  config: "mydiary_storage_config_v1",
  seeded: "mydiary_seeded_v1",
  user: "mydiary_current_user_v1",
  deviceOwner: "mydiary_device_owner_v1",
  aiConfig: "mydiary_ai_config_v1",
};

const USERS = [
  { id: "yuen", label: "yuen" },
  { id: "yayun", label: "yayun" },
];
const LEGACY_ROOT_OWNER = "yuen";
const DEFAULT_NOTE_COLOR_BY_AUTHOR = {
  yayun: "rose",
  yuen: "blue",
};
const VALID_NOTE_COLORS = new Set(["rose", "blue", "gold", "sage", "lavender"]);
const NOTES_PREVIEW_LIMIT = 4;
const NOTES_MARKER = "<!-- diary-notes -->";
const STICKIES_MARKER = "<!-- diary-stickies -->";
const VALID_STICKY_COLORS = new Set(["yellow", "mint", "pink"]);
const STICKY_COLLAPSE_CHARS = 120;

const SEASON_ASSETS = {
  spring: {
    char: "春",
    svg: '<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M16 26V13"/><path d="M16 17C16 10 21 6 26 6c0 6-4 11-10 11Z"/><path d="M16 20C16 14 11 10 6 10c0 6 4 10 10 10Z"/></svg>',
    particleColor: "#78b87d",
    particleShape: "border-radius: 75% 25% 75% 25%; width: 7px; height: 5px;",
  },
  summer: {
    char: "夏",
    svg: '<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M5 18c2.8-2.6 5.6-2.6 8.4 0s5.6 2.6 8.4 0 3.8-2.2 5.2-1.2"/><path d="M5 23c2.8-2.6 5.6-2.6 8.4 0s5.6 2.6 8.4 0 3.8-2.2 5.2-1.2"/><circle cx="21" cy="10" r="3.2"/></svg>',
    particleColor: "#63a8e0",
    particleShape: "border-radius: 50%; width: 5px; height: 5px; filter: blur(0.8px);",
  },
  autumn: {
    char: "秋",
    svg: '<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M16 26v-7"/><path d="M16 19C9 19 6 13 8 8c3 1 5.5 2.5 8 4.5 2.5-2 5-3.5 8-4.5 2 5-1 11-8 11Z"/><path d="M16 12.5V19"/></svg>',
    particleColor: "#d68d4b",
    particleShape: "border-radius: 60% 20% 60% 20%; width: 7px; height: 5px;",
  },
  winter: {
    char: "冬",
    svg: '<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M16 5v22M6.5 10.5l19 11M25.5 10.5l-19 11"/><path d="M13.5 7.5L16 10l2.5-2.5M13.5 24.5L16 22l2.5 2.5M8.5 14l2.5-.5.5-2.5M23.5 18l-2.5.5-.5 2.5"/></svg>',
    particleColor: "#9ab0c9",
    particleShape: "border-radius: 50%; width: 4px; height: 4px;",
  },
};

function getSeasonFromDate(dateStr) {
  const m = Number((dateStr || todayKey()).slice(5, 7));
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter";
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEPRECATED_GEMINI_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
]);

const WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

// ---------- 日期與文字工具 ----------
function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function todayKey() {
  return formatDateKey(new Date());
}

function shiftDays(dateStr, delta) {
  const d = parseDateKey(dateStr);
  d.setDate(d.getDate() + delta);
  return formatDateKey(d);
}

function countChars(text) {
  return (text || "").replace(/\s+/g, "").length;
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(b64.replace(/\n/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function toBase64Url(str) {
  return utf8ToBase64(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64u) {
  let b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return base64ToUtf8(b64);
}

function bytesToBase64Url(bytes) {
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64u) {
  let b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const PAIR_LINK_TTL_MS = 5 * 60 * 1000; // 5 分鐘
const PAIR_PBKDF2_ITERATIONS = 200000;

function generateSixDigitPin() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1000000).padStart(6, "0");
}

async function deriveAesKeyFromPin(pin, saltBytes) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: PAIR_PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptPairingPayload(payloadObj, pin, expiresAt) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("目前環境不支援瀏覽器加密，請從 https:// 線上網址產生加密配對連結。");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKeyFromPin(pin, salt);
  const plaintext = new TextEncoder().encode(
    JSON.stringify({ ...payloadObj, exp: expiresAt })
  );
  const cipherBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext
  );
  return {
    v: 1,
    exp: expiresAt,
    s: bytesToBase64Url(salt),
    iv: bytesToBase64Url(iv),
    c: bytesToBase64Url(new Uint8Array(cipherBuf)),
  };
}

async function decryptPairingEnvelope(envelope, pin) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("目前瀏覽器環境不支援解密。");
  }
  const salt = base64UrlToBytes(envelope.s);
  const iv = base64UrlToBytes(envelope.iv);
  const cipherBytes = base64UrlToBytes(envelope.c);
  const key = await deriveAesKeyFromPin(pin, salt);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    cipherBytes
  );
  const data = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!data.exp || Date.now() > data.exp) {
    throw new Error("EXPIRED");
  }
  return data;
}

function formatRemainingMmSs(expiresAt) {
  const remainSec = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
  const mm = String(Math.floor(remainSec / 60)).padStart(2, "0");
  const ss = String(remainSec % 60).padStart(2, "0");
  return { remainSec, text: `${mm}:${ss}` };
}

function serializeNotesBlock(notes) {
  if (!Array.isArray(notes) || notes.length === 0) return "";
  const blocks = notes.map((n) => {
    const id = String(n.id || `n_${Date.now()}`).replace(/"/g, "");
    const author = String(n.author || "yuen").replace(/"/g, "");
    const date = String(n.date || todayKey()).replace(/"/g, "");
    const color = VALID_NOTE_COLORS.has(n.color)
      ? n.color
      : DEFAULT_NOTE_COLOR_BY_AUTHOR[author] || "rose";
    const safeText = (n.text || "").replace(/\[\/note\]/gi, "[/note ]").trim();
    return `[note id="${id}" author="${author}" date="${date}" color="${color}"]\n${safeText}\n[/note]`;
  });
  return `\n\n${NOTES_MARKER}\n${blocks.join("\n\n")}`;
}

function serializeStickiesBlock(stickies) {
  if (!Array.isArray(stickies) || stickies.length === 0) return "";
  const blocks = stickies.map((s) => {
    const id = String(s.id || `s_${Date.now()}`).replace(/"/g, "");
    const color = VALID_STICKY_COLORS.has(s.color) ? s.color : "yellow";
    const safeText = (s.text || "").replace(/\[\/sticky\]/gi, "[/sticky ]").trim();
    return `[sticky id="${id}" color="${color}"]\n${safeText}\n[/sticky]`;
  });
  return `\n\n${STICKIES_MARKER}\n${blocks.join("\n\n")}`;
}

function parseBodyAndSections(rawBody) {
  const markers = [
    { type: "notes", idx: rawBody.indexOf(NOTES_MARKER), len: NOTES_MARKER.length },
    { type: "stickies", idx: rawBody.indexOf(STICKIES_MARKER), len: STICKIES_MARKER.length },
  ]
    .filter((m) => m.idx !== -1)
    .sort((a, b) => a.idx - b.idx);

  if (markers.length === 0) {
    return { content: rawBody, notes: [], stickies: [] };
  }

  const content = rawBody.slice(0, markers[0].idx).replace(/\s+$/, "");
  let notesRaw = "";
  let stickiesRaw = "";

  markers.forEach((m, i) => {
    const start = m.idx + m.len;
    const end = i + 1 < markers.length ? markers[i + 1].idx : rawBody.length;
    const slice = rawBody.slice(start, end);
    if (m.type === "notes") notesRaw = slice;
    if (m.type === "stickies") stickiesRaw = slice;
  });

  const notes = [];
  if (notesRaw) {
    const noteRegex = /\[note([^\]]*)\]\r?\n([\s\S]*?)\r?\n\[\/note\]/g;
    let match;
    let seq = 1;
    while ((match = noteRegex.exec(notesRaw)) !== null) {
      const attrStr = match[1] || "";
      const text = (match[2] || "").trim();
      const attrs = {};
      const attrRegex = /(\w+)="([^"]*)"/g;
      let am;
      while ((am = attrRegex.exec(attrStr)) !== null) {
        attrs[am[1]] = am[2];
      }
      const author = attrs.author || "yuen";
      const color = VALID_NOTE_COLORS.has(attrs.color)
        ? attrs.color
        : DEFAULT_NOTE_COLOR_BY_AUTHOR[author] || "rose";
      if (text) {
        notes.push({
          id: attrs.id || `n_${seq++}`,
          author,
          date: attrs.date || "",
          color,
          text,
        });
      }
    }
  }

  const stickies = [];
  if (stickiesRaw) {
    const stickyRegex = /\[sticky([^\]]*)\]\r?\n([\s\S]*?)\r?\n\[\/sticky\]/g;
    let match;
    let seq = 1;
    while ((match = stickyRegex.exec(stickiesRaw)) !== null) {
      const attrStr = match[1] || "";
      const text = (match[2] || "").trim();
      const attrs = {};
      const attrRegex = /(\w+)="([^"]*)"/g;
      let am;
      while ((am = attrRegex.exec(attrStr)) !== null) {
        attrs[am[1]] = am[2];
      }
      const color = VALID_STICKY_COLORS.has(attrs.color) ? attrs.color : "yellow";
      if (text) {
        stickies.push({
          id: attrs.id || `s_${seq++}`,
          color,
          text,
        });
      }
    }
  }

  return { content, notes, stickies };
}

function entryToMarkdown(entry) {
  const body = (entry.content || "").replace(/\s+$/, "");
  const notesPart = serializeNotesBlock(entry.notes);
  const stickiesPart = serializeStickiesBlock(entry.stickies);
  return [
    "---",
    `date: ${entry.date}`,
    `updatedAt: ${entry.updatedAt || new Date().toISOString()}`,
    "---",
    "",
    `${body}${notesPart}${stickiesPart}`,
  ].join("\n");
}

function markdownToEntry(dateStr, rawText, metaExtra = {}) {
  const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    const parsed = parseBodyAndSections(rawText.trim());
    return {
      date: dateStr,
      content: parsed.content,
      notes: parsed.notes,
      stickies: parsed.stickies,
      updatedAt: "",
      sha: metaExtra.sha || null,
      filePath: metaExtra.filePath || null,
      isLegacyRoot: Boolean(metaExtra.isLegacyRoot),
    };
  }
  const metaLines = match[1].split(/\r?\n/);
  const meta = {};
  metaLines.forEach((line) => {
    const idx = line.indexOf(":");
    if (idx > 0) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      meta[k] = v;
    }
  });
  const rawBody = match[2].replace(/^\r?\n/, "");
  const parsed = parseBodyAndSections(rawBody);
  return {
    date: meta.date || dateStr,
    updatedAt: meta.updatedAt || "",
    content: parsed.content || meta.title || "",
    notes: parsed.notes,
    stickies: parsed.stickies,
    sha: metaExtra.sha || null,
    filePath: metaExtra.filePath || null,
    isLegacyRoot: Boolean(metaExtra.isLegacyRoot),
  };
}

// ---------- GitHub API 封裝 ----------
async function ghRequest(config, path, options = {}) {
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let message = `GitHub API 錯誤 (${res.status})`;
    try {
      const err = await res.json();
      if (err && err.message) message = `${message}: ${err.message}`;
    } catch (_) {}
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res.json();
}

async function fetchUserDataFromGitHub(config, userId) {
  const branch = config.branch || "main";
  const entries = {};
  const summaries = {};
  const userPrefixRegex = new RegExp(`^${userId}/(\\d{4})/(\\d{4}-\\d{2}-\\d{2})\\.md$`);
  const summaryPrefixRegex = new RegExp(`^${userId}/(\\d{4})/(\\d{4}-\\d{2})-summary\\.md$`);
  const legacyRootRegex = /^(\d{4})\/(\d{4}-\d{2}-\d{2})\.md$/;

  try {
    const treeData = await ghRequest(
      config,
      `git/trees/${encodeURIComponent(branch)}?recursive=1`
    );
    const items = treeData.tree || [];

    const userFiles = [];
    const summaryFiles = [];
    const seenDates = new Set();

    items.forEach((item) => {
      if (item.type !== "blob") return;
      const m = item.path.match(userPrefixRegex);
      if (m) {
        seenDates.add(m[2]);
        userFiles.push({ path: item.path, dateStr: m[2], isLegacyRoot: false });
        return;
      }
      const sm = item.path.match(summaryPrefixRegex);
      if (sm) {
        summaryFiles.push({ path: item.path, ym: sm[2] });
      }
    });

    if (userId === LEGACY_ROOT_OWNER) {
      items.forEach((item) => {
        if (item.type !== "blob") return;
        const m = item.path.match(legacyRootRegex);
        if (m && !seenDates.has(m[2])) {
          seenDates.add(m[2]);
          userFiles.push({ path: item.path, dateStr: m[2], isLegacyRoot: true });
        }
      });
    }

    const batchSize = 8;
    for (let i = 0; i < userFiles.length; i += batchSize) {
      const batch = userFiles.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (file) => {
          const data = await ghRequest(
            config,
            `contents/${file.path}?ref=${encodeURIComponent(branch)}`
          );
          const raw = base64ToUtf8(data.content || "");
          entries[file.dateStr] = markdownToEntry(file.dateStr, raw, {
            sha: data.sha,
            filePath: file.path,
            isLegacyRoot: file.isLegacyRoot,
          });
        })
      );
    }

    for (let i = 0; i < summaryFiles.length; i += batchSize) {
      const batch = summaryFiles.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (file) => {
          const data = await ghRequest(
            config,
            `contents/${file.path}?ref=${encodeURIComponent(branch)}`
          );
          const raw = base64ToUtf8(data.content || "").trim();
          summaries[file.ym] = {
            ym: file.ym,
            text: raw,
            sha: data.sha,
          };
        })
      );
    }
  } catch (err) {
    if (err.status === 404 || err.status === 409) {
      return { entries: {}, summaries: {} };
    }
    throw err;
  }
  return { entries, summaries };
}

async function fetchUserEntriesFromGitHub(config, userId) {
  const { entries } = await fetchUserDataFromGitHub(config, userId);
  return entries;
}

async function saveMonthlySummaryToGitHub(config, userId, ym, text, existingSha = null) {
  const branch = config.branch || "main";
  const year = ym.slice(0, 4);
  const filePath = `${userId}/${year}/${ym}-summary.md`;
  let sha = existingSha;

  if (!sha) {
    try {
      const existing = await ghRequest(
        config,
        `contents/${filePath}?ref=${encodeURIComponent(branch)}`
      );
      sha = existing.sha;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
  }

  const payload = {
    message: `summary(${userId}): update ${ym}`,
    content: utf8ToBase64(text),
    branch,
  };
  if (sha) payload.sha = sha;

  const result = await ghRequest(config, `contents/${filePath}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return result.content.sha;
}

async function saveEntryToGitHub(config, userId, entry) {
  const branch = config.branch || "main";
  const year = entry.date.slice(0, 4);
  const targetPath = `${userId}/${year}/${entry.date}.md`;
  let targetSha = entry.isLegacyRoot ? null : entry.sha || null;

  if (!targetSha) {
    try {
      const existing = await ghRequest(
        config,
        `contents/${targetPath}?ref=${encodeURIComponent(branch)}`
      );
      targetSha = existing.sha;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
  }

  const payload = {
    message: `diary(${userId}): update ${entry.date}`,
    content: utf8ToBase64(entryToMarkdown(entry)),
    branch,
  };
  if (targetSha) payload.sha = targetSha;

  const result = await ghRequest(config, `contents/${targetPath}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  // 若原本是舊根目錄檔案，寫入新資料夾成功後自動清理舊檔
  if (entry.isLegacyRoot && entry.filePath && entry.filePath !== targetPath && entry.sha) {
    try {
      await ghRequest(config, `contents/${entry.filePath}`, {
        method: "DELETE",
        body: JSON.stringify({
          message: `diary(${userId}): move ${entry.date} to ${userId}/`,
          sha: entry.sha,
          branch,
        }),
      });
    } catch (_) {
      // 新檔已寫入成功，清理舊檔失敗不影響本次儲存
    }
  }

  return {
    sha: result.content.sha,
    filePath: targetPath,
    isLegacyRoot: false,
  };
}

async function deleteEntryFromGitHub(config, userId, entry) {
  const branch = config.branch || "main";
  const year = entry.date.slice(0, 4);
  const filePath = entry.filePath || `${userId}/${year}/${entry.date}.md`;
  let sha = entry.sha;
  if (!sha) {
    const existing = await ghRequest(
      config,
      `contents/${filePath}?ref=${encodeURIComponent(branch)}`
    );
    sha = existing.sha;
  }
  await ghRequest(config, `contents/${filePath}`, {
    method: "DELETE",
    body: JSON.stringify({
      message: `diary(${userId}): delete ${entry.date}`,
      sha,
      branch,
    }),
  });
}

// ---------- 應用程式狀態 ----------
const state = {
  theme: "dark",
  ambiance: true,
  currentSeason: "winter",
  view: "write",
  deviceOwner: "yuen", // 這台裝置的主人（我是誰）
  currentUser: "yuen", // 目前正在看／寫誰的日記
  selectedDate: todayKey(),
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth(), // 0-indexed
  statsYear: new Date().getFullYear(),
  summaryYm: todayKey().slice(0, 7),
  summaryBusy: false,
  searchFilter: "all",
  entries: {}, // 目前使用者的日記
  summaries: {}, // 目前使用者的每月溫柔小結 { "YYYY-MM": { ym, text, sha? } }
  otdDismissedDate: null,
  otdSelectedDate: null,
  config: {
    mode: "local",
    owner: "",
    repo: "",
    branch: "main",
    token: "",
  },
  aiConfig: {
    apiKey: "",
    model: DEFAULT_GEMINI_MODEL,
  },
  aiMessages: [], // { role: "user" | "model", text, isError? }
  aiDiaryCache: null, // { yuen: {...}, yayun: {...} }
  aiRangeMode: "all", // "all" | "30d" | "90d" | "year:YYYY" | "custom"
  aiRangeFrom: "",
  aiRangeTo: "",
  aiBusy: false,
  dirty: false,
  loading: false,
  autoSaveTimer: null,
  flipRafId: null,
  notesExpanded: false,
  noteComposerAuthor: "yayun",
  noteComposerColor: "rose",
  editingNoteId: null,
  stickyComposerColor: "yellow",
  editingStickyId: null,
  expandedStickyIds: new Set(),
};

// ---------- DOM 參照 ----------
const els = {
  html: document.documentElement,
  sidebar: document.getElementById("sidebar"),
  sidebarBackdrop: document.getElementById("sidebarBackdrop"),
  mobileMenuBtn: document.getElementById("mobileMenuBtn"),
  mobileDateTitle: document.getElementById("mobileDateTitle"),
  syncNowBtn: document.getElementById("syncNowBtn"),
  ambianceToggle: document.getElementById("ambianceToggle"),
  themeToggle: document.getElementById("themeToggle"),
  mobileThemeToggle: document.getElementById("mobileThemeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  settingsBtn: document.getElementById("settingsBtn"),
  ambientParticles: document.getElementById("ambientParticles"),
  seasonSeal: document.getElementById("seasonSeal"),
  newNotesBanner: document.getElementById("newNotesBanner"),
  newNotesText: document.getElementById("newNotesText"),
  jumpNewNoteBtn: document.getElementById("jumpNewNoteBtn"),
  dismissNewNotesBtn: document.getElementById("dismissNewNotesBtn"),
  onThisDayCard: document.getElementById("onThisDayCard"),
  otdYearPills: document.getElementById("otdYearPills"),
  otdJumpBtn: document.getElementById("otdJumpBtn"),
  otdDismissBtn: document.getElementById("otdDismissBtn"),
  otdQuote: document.getElementById("otdQuote"),
  userPills: document.querySelectorAll(".user-pill"),
  navTabs: document.querySelectorAll(".nav-tab"),
  viewWrite: document.getElementById("viewWrite"),
  viewStats: document.getElementById("viewStats"),
  viewAi: document.getElementById("viewAi"),
  mainContent: document.querySelector(".main-content"),
  paperSheet: document.getElementById("paperSheet"),
  paperFlipLayer: document.getElementById("paperFlipLayer"),
  prevMonthBtn: document.getElementById("prevMonthBtn"),
  nextMonthBtn: document.getElementById("nextMonthBtn"),
  calendarYearSelect: document.getElementById("calendarYearSelect"),
  calendarMonthSelect: document.getElementById("calendarMonthSelect"),
  calendarGrid: document.getElementById("calendarGrid"),
  todayBtn: document.getElementById("todayBtn"),
  monthEntryCount: document.getElementById("monthEntryCount"),
  openMonthSummaryBtn: document.getElementById("openMonthSummaryBtn"),
  selectedDateHeading: document.getElementById("selectedDateHeading"),
  selectedDateSub: document.getElementById("selectedDateSub"),
  prevDayBtn: document.getElementById("prevDayBtn"),
  nextDayBtn: document.getElementById("nextDayBtn"),
  saveStatus: document.getElementById("saveStatus"),
  deleteEntryBtn: document.getElementById("deleteEntryBtn"),
  saveEntryBtn: document.getElementById("saveEntryBtn"),
  entryContent: document.getElementById("entryContent"),
  notesCountBadge: document.getElementById("notesCountBadge"),
  toggleNotesCollapseBtn: document.getElementById("toggleNotesCollapseBtn"),
  openNoteComposerBtn: document.getElementById("openNoteComposerBtn"),
  notesList: document.getElementById("notesList"),
  noteComposer: document.getElementById("noteComposer"),
  noteAuthorBtns: document.querySelectorAll(".note-author-btn"),
  inkSwatches: document.querySelectorAll(".ink-swatch"),
  noteComposerDateHint: document.getElementById("noteComposerDateHint"),
  noteComposerInput: document.getElementById("noteComposerInput"),
  cancelNoteBtn: document.getElementById("cancelNoteBtn"),
  submitNoteBtn: document.getElementById("submitNoteBtn"),
  stickiesCountBadge: document.getElementById("stickiesCountBadge"),
  openStickyComposerBtn: document.getElementById("openStickyComposerBtn"),
  stickyComposer: document.getElementById("stickyComposer"),
  stickySwatches: document.querySelectorAll(".sticky-swatch"),
  stickyComposerInput: document.getElementById("stickyComposerInput"),
  cancelStickyBtn: document.getElementById("cancelStickyBtn"),
  submitStickyBtn: document.getElementById("submitStickyBtn"),
  stickiesList: document.getElementById("stickiesList"),
  wordCount: document.getElementById("wordCount"),
  statsYearSelect: document.getElementById("statsYearSelect"),
  exportYearBtn: document.getElementById("exportYearBtn"),
  statTotalEntries: document.getElementById("statTotalEntries"),
  statTotalWords: document.getElementById("statTotalWords"),
  summaryMetaText: document.getElementById("summaryMetaText"),
  summaryMonthSelect: document.getElementById("summaryMonthSelect"),
  generateSummaryBtn: document.getElementById("generateSummaryBtn"),
  monthlySummaryBody: document.getElementById("monthlySummaryBody"),
  yearSummaryText: document.getElementById("yearSummaryText"),
  heatmapGrid: document.getElementById("heatmapGrid"),
  searchInput: document.getElementById("searchInput"),
  searchFilterChips: document.querySelectorAll("#searchFilterChips .filter-chip"),
  searchCountText: document.getElementById("searchCountText"),
  searchResults: document.getElementById("searchResults"),
  settingsModal: document.getElementById("settingsModal"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  ownerPills: document.querySelectorAll(".owner-pill"),
  modeRadios: document.querySelectorAll('input[name="storageMode"]'),
  githubConfigFields: document.getElementById("githubConfigFields"),
  ghOwner: document.getElementById("ghOwner"),
  ghRepo: document.getElementById("ghRepo"),
  ghBranch: document.getElementById("ghBranch"),
  ghToken: document.getElementById("ghToken"),
  toggleGhTokenBtn: document.getElementById("toggleGhTokenBtn"),
  copyGhTokenBtn: document.getElementById("copyGhTokenBtn"),
  connectGithubBtn: document.getElementById("connectGithubBtn"),
  migrateLegacyBtn: document.getElementById("migrateLegacyBtn"),
  logoutGithubBtn: document.getElementById("logoutGithubBtn"),
  githubStatusMsg: document.getElementById("githubStatusMsg"),
  pairUserSelect: document.getElementById("pairUserSelect"),
  pairIncludeGemini: document.getElementById("pairIncludeGemini"),
  generateEncLinkBtn: document.getElementById("generateEncLinkBtn"),
  generateQrBtn: document.getElementById("generateQrBtn"),
  copyPairLinkBtn: document.getElementById("copyPairLinkBtn"),
  hideQrBtn: document.getElementById("hideQrBtn"),
  encLinkArea: document.getElementById("encLinkArea"),
  encPinCode: document.getElementById("encPinCode"),
  encCountdown: document.getElementById("encCountdown"),
  copyEncLinkBtn: document.getElementById("copyEncLinkBtn"),
  copyEncPinBtn: document.getElementById("copyEncPinBtn"),
  qrPreviewArea: document.getElementById("qrPreviewArea"),
  qrCanvasBox: document.getElementById("qrCanvasBox"),
  unlockPairModal: document.getElementById("unlockPairModal"),
  closeUnlockBtn: document.getElementById("closeUnlockBtn"),
  unlockPairForm: document.getElementById("unlockPairForm"),
  unlockLineHint: document.getElementById("unlockLineHint"),
  unlockCountdown: document.getElementById("unlockCountdown"),
  unlockPinInput: document.getElementById("unlockPinInput"),
  unlockStatusMsg: document.getElementById("unlockStatusMsg"),
  unlockSubmitBtn: document.getElementById("unlockSubmitBtn"),
  geminiApiKey: document.getElementById("geminiApiKey"),
  toggleGeminiKeyBtn: document.getElementById("toggleGeminiKeyBtn"),
  copyGeminiKeyBtn: document.getElementById("copyGeminiKeyBtn"),
  geminiModel: document.getElementById("geminiModel"),
  refreshModelsBtn: document.getElementById("refreshModelsBtn"),
  saveAiConfigBtn: document.getElementById("saveAiConfigBtn"),
  clearAiConfigBtn: document.getElementById("clearAiConfigBtn"),
  aiConfigStatusMsg: document.getElementById("aiConfigStatusMsg"),
  toast: document.getElementById("toast"),
  aiRefreshBtn: document.getElementById("aiRefreshBtn"),
  aiClearBtn: document.getElementById("aiClearBtn"),
  aiRangeChips: document.getElementById("aiRangeChips"),
  aiCustomRangeWrap: document.getElementById("aiCustomRangeWrap"),
  aiRangeFrom: document.getElementById("aiRangeFrom"),
  aiRangeTo: document.getElementById("aiRangeTo"),
  aiNoKeyBanner: document.getElementById("aiNoKeyBanner"),
  aiOpenSettingsBtn: document.getElementById("aiOpenSettingsBtn"),
  aiMessages: document.getElementById("aiMessages"),
  aiForm: document.getElementById("aiForm"),
  aiInput: document.getElementById("aiInput"),
  aiSendBtn: document.getElementById("aiSendBtn"),
  seedSampleBtn: document.getElementById("seedSampleBtn"),
  clearLocalBtn: document.getElementById("clearLocalBtn"),
};

// ---------- 主題與四季氛圍 ----------
function updateThemeColorMeta() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const bg = getComputedStyle(els.html).getPropertyValue("--bg-elevated").trim();
  if (bg) meta.setAttribute("content", bg);
}

function applyTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";
  els.html.setAttribute("data-theme", state.theme);
  const icon = state.theme === "dark" ? "☀️" : "🌙";
  els.themeIcon.textContent = icon;
  els.mobileThemeToggle.textContent = icon;
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  requestAnimationFrame(updateThemeColorMeta);
}

function applyAmbiance(enabled) {
  state.ambiance = Boolean(enabled);
  els.html.setAttribute("data-ambiance", state.ambiance ? "on" : "off");
  els.ambianceToggle.classList.toggle("dimmed", !state.ambiance);
  els.ambianceToggle.title = state.ambiance
    ? "四季光暈氛圍：開（點擊關閉）"
    : "四季光暈氛圍：關（點擊開啟）";
  localStorage.setItem(STORAGE_KEYS.ambiance, state.ambiance ? "on" : "off");
  requestAnimationFrame(updateThemeColorMeta);
}

function renderSeasonalParticles(seasonKey) {
  const cfg = SEASON_ASSETS[seasonKey] || SEASON_ASSETS.winter;
  els.ambientParticles.innerHTML = "";
  const positions = [3, 8, 13, 87, 92, 96];
  positions.forEach((leftPct, i) => {
    const dot = document.createElement("span");
    dot.className = "ambient-particle";
    dot.style.cssText = `
      left: ${leftPct}%;
      top: ${(i * 19) % 40}px;
      background: ${cfg.particleColor};
      ${cfg.particleShape}
      animation-duration: ${12 + (i % 3) * 3}s;
      animation-delay: -${i * 2.4}s;
    `;
    els.ambientParticles.appendChild(dot);
  });
}

function applySeasonForDate(dateStr) {
  const season = getSeasonFromDate(dateStr);
  const changed = season !== state.currentSeason || !els.seasonSeal.innerHTML;
  state.currentSeason = season;
  els.html.setAttribute("data-season", season);
  if (changed) {
    const cfg = SEASON_ASSETS[season];
    els.seasonSeal.innerHTML = `${cfg.svg}<span class="season-seal-char">${cfg.char}</span>`;
    renderSeasonalParticles(season);
    requestAnimationFrame(updateThemeColorMeta);
  }
}

// ---------- 範例日記（僅供首次試玩體驗） ----------
function createSampleEntries() {
  const today = todayKey();
  const d1 = shiftDays(today, -1);
  const d3 = shiftDays(today, -3);
  return {
    [d3]: {
      date: d3,
      content:
        "中午和老婆去巷口新開的拉麵店，湯頭很濃郁。晚上散步回家的路上聊了很多明年想做的事，覺得很放鬆。",
      updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    [d1]: {
      date: d1,
      content:
        "下班有點累，晚上因為家事分工的小事跟老婆小吵了一下，但冷靜十幾分鐘後有把話講開。提醒自己累的時候語氣要放慢一點。",
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
    },
    [today]: {
      date: today,
      content:
        "今天在 Chrome 打開自己的 MyDiary 原型！可以點左邊日曆補寫前幾天的日記，之後也準備接上自己的 GitHub 私人倉庫。",
      updatedAt: new Date().toISOString(),
    },
  };
}

// ---------- 儲存讀寫 ----------
function loadLocalConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config);
    if (raw) {
      state.config = { ...state.config, ...JSON.parse(raw) };
    }
  } catch (_) {}
}

function saveLocalConfig() {
  localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(state.config));
}

function loadAiConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.aiConfig);
    if (raw) {
      state.aiConfig = { ...state.aiConfig, ...JSON.parse(raw) };
      if (!state.aiConfig.model || DEPRECATED_GEMINI_MODELS.has(state.aiConfig.model)) {
        state.aiConfig.model = DEFAULT_GEMINI_MODEL;
        saveAiConfig();
      }
    }
  } catch (_) {}
}

function saveAiConfig() {
  localStorage.setItem(STORAGE_KEYS.aiConfig, JSON.stringify(state.aiConfig));
}

function readLocalStoreAllUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.entries);
    if (raw) {
      const parsed = JSON.parse(raw);
      // 相容舊版扁平結構（將日期鍵值升級歸入 yuen）
      const keys = Object.keys(parsed);
      const looksFlat = keys.some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
      if (looksFlat) {
        const upgraded = { yuen: parsed, yayun: {} };
        localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(upgraded));
        return upgraded;
      }
      return { yuen: {}, yayun: {}, ...parsed };
    }
  } catch (_) {}

  if (!localStorage.getItem(STORAGE_KEYS.seeded)) {
    const seeded = { yuen: createSampleEntries(), yayun: {} };
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(seeded));
    localStorage.setItem(STORAGE_KEYS.seeded, "1");
    return seeded;
  }
  return { yuen: {}, yayun: {} };
}

function loadLocalEntries() {
  const all = readLocalStoreAllUsers();
  state.entries = all[state.currentUser] || {};
}

function saveLocalEntries() {
  const all = readLocalStoreAllUsers();
  all[state.currentUser] = state.entries;
  localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(all));
}

function readLocalSummariesAllUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.summaries);
    if (raw) return { yuen: {}, yayun: {}, ...JSON.parse(raw) };
  } catch (_) {}
  return { yuen: {}, yayun: {} };
}

function loadLocalSummaries() {
  const all = readLocalSummariesAllUsers();
  state.summaries = all[state.currentUser] || {};
}

function saveLocalSummaries() {
  const all = readLocalSummariesAllUsers();
  all[state.currentUser] = state.summaries;
  localStorage.setItem(STORAGE_KEYS.summaries, JSON.stringify(all));
}

function readSeenNoteIds(userId) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.seenNotes);
    if (raw) {
      const parsed = JSON.parse(raw);
      return new Set(Array.isArray(parsed[userId]) ? parsed[userId] : []);
    }
  } catch (_) {}
  return new Set();
}

function markNotesSeen(userId, noteIds) {
  if (!noteIds || noteIds.length === 0) return;
  let parsed = {};
  try {
    parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.seenNotes) || "{}");
  } catch (_) {}
  const set = new Set(Array.isArray(parsed[userId]) ? parsed[userId] : []);
  noteIds.forEach((id) => set.add(id));
  parsed[userId] = Array.from(set);
  localStorage.setItem(STORAGE_KEYS.seenNotes, JSON.stringify(parsed));
}

function updateDeviceOwnerUI() {
  els.ownerPills.forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.owner === state.deviceOwner);
  });
}

function getUnreadPartnerNotes() {
  // 只在瀏覽「自己（裝置主人）」的日記時檢查對方留下的未讀批註
  if (state.currentUser !== state.deviceOwner) return [];
  const seen = readSeenNoteIds(state.deviceOwner);
  const unread = [];
  const datesDesc = Object.keys(state.entries).sort().reverse();
  datesDesc.forEach((dateStr) => {
    const notes = state.entries[dateStr]?.notes;
    if (!Array.isArray(notes)) return;
    notes.forEach((n) => {
      if (n.author && n.author !== state.deviceOwner && !seen.has(n.id)) {
        unread.push({ date: dateStr, note: n });
      }
    });
  });
  return unread;
}

function renderNewNotesBanner() {
  const unread = getUnreadPartnerNotes();
  if (unread.length === 0) {
    els.newNotesBanner.classList.add("hidden");
    els.newNotesBanner.dataset.targetDate = "";
    return;
  }
  const latest = unread[0];
  const extra = unread.length > 1 ? `（共 ${unread.length} 則新批註）` : "";
  els.newNotesText.textContent = `🌸 ${latest.note.author} 在 ${latest.date} 留了一則新批註${extra}`;
  els.newNotesBanner.dataset.targetDate = latest.date;
  els.newNotesBanner.classList.remove("hidden");
}

function updateUserUI() {
  els.userPills.forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.user === state.currentUser);
  });
}

function updateStorageBadge() {
  const isGh = state.config.mode === "github" && state.config.owner && state.config.repo;
  els.syncNowBtn.classList.toggle("hidden", !isGh);
}

function getLegacyRootEntries() {
  return Object.values(state.entries).filter((e) => e && e.isLegacyRoot);
}

async function loadEntriesForCurrentUser() {
  state.loading = true;
  if (state.config.mode === "github" && state.config.owner && state.config.repo && state.config.token) {
    updateStorageBadge();
    els.saveStatus.textContent = `同步 ${state.currentUser} 中...`;
    try {
      const remote = await fetchUserDataFromGitHub(state.config, state.currentUser);
      state.entries = remote.entries;
      state.summaries = remote.summaries;
    } catch (err) {
      state.entries = {};
      state.summaries = {};
      els.saveStatus.textContent = `GitHub 同步失敗：${err.message}`;
    }
  } else {
    state.config.mode = "local";
    loadLocalEntries();
    loadLocalSummaries();
    updateStorageBadge();
  }
  state.loading = false;
  renderCalendar();
  renderEditor();
  renderNewNotesBanner();
  if (state.view === "stats") renderStats();
  if (state.view === "ai") renderAiRangeChips();
}

async function switchUser(nextUserId) {
  if (!USERS.some((u) => u.id === nextUserId) || nextUserId === state.currentUser) {
    return;
  }
  if (state.dirty) {
    await saveCurrentEntry();
  }
  state.currentUser = nextUserId;
  localStorage.setItem(STORAGE_KEYS.user, state.currentUser);
  updateUserUI();
  await loadEntriesForCurrentUser();
}

// ---------- 畫面渲染 ----------
function renderCalendarSelectors() {
  const currentYear = new Date().getFullYear();
  const entryDates = Object.keys(state.entries);

  const yearCounts = {};
  const monthCounts = Array(12).fill(0);
  let minYear = Math.min(2020, currentYear, state.calendarYear);
  let maxYear = Math.max(currentYear + 2, state.calendarYear);

  entryDates.forEach((d) => {
    const y = Number(d.slice(0, 4));
    const m = Number(d.slice(5, 7)) - 1;
    if (!Number.isNaN(y)) {
      yearCounts[y] = (yearCounts[y] || 0) + 1;
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
      if (y === state.calendarYear && m >= 0 && m < 12) {
        monthCounts[m]++;
      }
    }
  });

  // 年份由新到舊排列，方便快速往回跳（例如從 2036 直接切回 2026）
  const yearOptions = [];
  for (let y = maxYear; y >= minYear; y--) {
    const count = yearCounts[y] || 0;
    const label = count > 0 ? `${y}年 (${count})` : `${y}年`;
    yearOptions.push(
      `<option value="${y}" ${y === state.calendarYear ? "selected" : ""}>${label}</option>`
    );
  }
  els.calendarYearSelect.innerHTML = yearOptions.join("");

  const monthOptions = [];
  for (let m = 0; m < 12; m++) {
    const count = monthCounts[m];
    const label = count > 0 ? `${m + 1}月 (${count})` : `${m + 1}月`;
    monthOptions.push(
      `<option value="${m}" ${m === state.calendarMonth ? "selected" : ""}>${label}</option>`
    );
  }
  els.calendarMonthSelect.innerHTML = monthOptions.join("");
}

function renderCalendar() {
  const year = state.calendarYear;
  const month = state.calendarMonth;
  renderCalendarSelectors();

  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const today = todayKey();
  const fragment = document.createDocumentFragment();
  let monthCount = 0;

  // 補上個月尾端
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    const d = new Date(year, month - 1, dayNum);
    fragment.appendChild(createDayButton(formatDateKey(d), dayNum, true, today));
  }

  // 當月
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dateStr = formatDateKey(new Date(year, month, dayNum));
    if (state.entries[dateStr]) monthCount++;
    fragment.appendChild(createDayButton(dateStr, dayNum, false, today));
  }

  // 補下個月開頭至滿週
  const totalCells = startWeekday + daysInMonth;
  const trailing = (7 - (totalCells % 7)) % 7;
  for (let dayNum = 1; dayNum <= trailing; dayNum++) {
    const d = new Date(year, month + 1, dayNum);
    fragment.appendChild(createDayButton(formatDateKey(d), dayNum, true, today));
  }

  els.calendarGrid.innerHTML = "";
  els.calendarGrid.appendChild(fragment);
  els.monthEntryCount.textContent = `本月 ${monthCount} 篇`;
}

function createDayButton(dateStr, dayNum, isOtherMonth, today) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "cal-day";
  btn.textContent = dayNum;
  if (isOtherMonth) btn.classList.add("other-month");
  if (dateStr === today) btn.classList.add("today");
  if (dateStr === state.selectedDate) btn.classList.add("selected");
  if (state.entries[dateStr]) btn.classList.add("has-entry");

  btn.addEventListener("click", () => {
    selectDate(dateStr);
    closeMobileSidebar();
  });
  return btn;
}

function renderEditor() {
  const dateObj = parseDateKey(state.selectedDate);
  const y = dateObj.getFullYear();
  const m = dateObj.getMonth() + 1;
  const d = dateObj.getDate();
  const weekday = WEEKDAYS[dateObj.getDay()];

  els.selectedDateHeading.textContent = `${y} 年 ${m} 月 ${d} 日`;
  const isToday = state.selectedDate === todayKey();
  els.selectedDateSub.textContent = isToday
    ? `${weekday} · 今天 · ${state.currentUser}`
    : `${weekday} · ${state.currentUser}`;
  els.mobileDateTitle.textContent = `[${state.currentUser}] ${m}/${d} (${weekday})`;

  const entry = state.entries[state.selectedDate];
  els.entryContent.value = entry ? entry.content || "" : "";

  els.deleteEntryBtn.classList.toggle("hidden", !entry);
  updateWordCount();
  els.saveStatus.textContent = entry ? "已儲存" : "空白日期";
  state.dirty = false;
  state.notesExpanded = false;
  state.expandedStickyIds = new Set();
  closeNoteComposer();
  closeStickyComposer();
  applySeasonForDate(state.selectedDate);
  renderNotes();
  renderStickies();
  renderOnThisDay();

  // 只有在看自己（裝置主人）的日記時，看過該天對方的批註才標記為已讀
  if (state.currentUser === state.deviceOwner && entry && Array.isArray(entry.notes)) {
    const partnerIds = entry.notes
      .filter((n) => n.author && n.author !== state.deviceOwner)
      .map((n) => n.id);
    if (partnerIds.length > 0) {
      markNotesSeen(state.deviceOwner, partnerIds);
    }
  }
  renderNewNotesBanner();
}

function renderOnThisDay() {
  if (state.otdDismissedDate === state.selectedDate) {
    els.onThisDayCard.classList.add("hidden");
    return;
  }

  const mmdd = state.selectedDate.slice(5);
  const currentYear = Number(state.selectedDate.slice(0, 4));
  const pastMatches = Object.keys(state.entries)
    .filter((d) => {
      if (d.slice(5) !== mmdd) return false;
      const y = Number(d.slice(0, 4));
      const e = state.entries[d];
      return y < currentYear && e && (e.content || "").trim().length > 0;
    })
    .sort()
    .reverse();

  if (pastMatches.length === 0) {
    els.onThisDayCard.classList.add("hidden");
    state.otdSelectedDate = null;
    return;
  }

  if (!state.otdSelectedDate || !pastMatches.includes(state.otdSelectedDate)) {
    state.otdSelectedDate = pastMatches[0];
  }

  els.otdYearPills.innerHTML = "";
  pastMatches.forEach((d) => {
    const y = Number(d.slice(0, 4));
    const diff = currentYear - y;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `otd-year-btn${d === state.otdSelectedDate ? " active" : ""}`;
    btn.textContent = `${diff} 年前 (${y})`;
    btn.addEventListener("click", () => {
      state.otdSelectedDate = d;
      renderOnThisDay();
    });
    els.otdYearPills.appendChild(btn);
  });

  const targetEntry = state.entries[state.otdSelectedDate];
  const cleanText = (targetEntry.content || "").trim().replace(/\s+/g, " ");
  const excerpt = cleanText.length > 110 ? `${cleanText.slice(0, 110)}……` : cleanText;
  els.otdQuote.textContent = `「${excerpt}」`;
  els.onThisDayCard.classList.remove("hidden");
}

function getNotesForSelectedDate() {
  const entry = state.entries[state.selectedDate];
  return entry && Array.isArray(entry.notes) ? entry.notes : [];
}

function computeYearsLaterLabel(entryDateStr, noteDateStr) {
  if (!entryDateStr || !noteDateStr) return "";
  const ey = Number(entryDateStr.slice(0, 4));
  const ny = Number(noteDateStr.slice(0, 4));
  const diff = ny - ey;
  if (diff >= 1) return `${diff} 年後回顧`;
  return "";
}

function updateNoteComposerControlsUI() {
  els.noteAuthorBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.author === state.noteComposerAuthor);
  });
  els.inkSwatches.forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.color === state.noteComposerColor);
  });
  const colorVar = `var(--ink-${state.noteComposerColor})`;
  els.noteComposerInput.style.color = colorVar;
  els.submitNoteBtn.textContent = state.editingNoteId ? "更新註解" : "加入註解";
}

function openNoteComposer(editNote = null) {
  if (editNote) {
    state.editingNoteId = editNote.id;
    state.noteComposerAuthor = editNote.author || state.currentUser;
    state.noteComposerColor = VALID_NOTE_COLORS.has(editNote.color)
      ? editNote.color
      : DEFAULT_NOTE_COLOR_BY_AUTHOR[state.noteComposerAuthor] || "rose";
    els.noteComposerInput.value = editNote.text || "";
    els.noteComposerDateHint.textContent = editNote.date ? `註解日期：${editNote.date}` : "";
  } else {
    state.editingNoteId = null;
    // 永遠預設帶入「這台裝置的主人（我是誰）」作為署名與墨水色
    state.noteComposerAuthor = state.deviceOwner;
    state.noteComposerColor = DEFAULT_NOTE_COLOR_BY_AUTHOR[state.noteComposerAuthor] || "blue";
    els.noteComposerInput.value = "";
    els.noteComposerDateHint.textContent = `日期：${todayKey()}`;
  }
  updateNoteComposerControlsUI();
  els.noteComposer.classList.remove("hidden");
  setTimeout(() => els.noteComposerInput.focus(), 40);
}

function closeNoteComposer() {
  state.editingNoteId = null;
  els.noteComposer.classList.add("hidden");
  els.noteComposerInput.value = "";
}

function renderNotes() {
  const notes = getNotesForSelectedDate();
  els.notesCountBadge.textContent = `${notes.length} 則`;

  const hasOverflow = notes.length > NOTES_PREVIEW_LIMIT;
  els.toggleNotesCollapseBtn.classList.toggle("hidden", !hasOverflow);
  if (hasOverflow) {
    els.toggleNotesCollapseBtn.textContent = state.notesExpanded
      ? "收合部分"
      : `展開全部 (${notes.length})`;
  }

  els.notesList.innerHTML = "";
  if (notes.length === 0) {
    return;
  }

  const visibleNotes =
    hasOverflow && !state.notesExpanded
      ? notes.slice(notes.length - NOTES_PREVIEW_LIMIT)
      : notes;

  if (hasOverflow && !state.notesExpanded) {
    const hiddenCount = notes.length - NOTES_PREVIEW_LIMIT;
    const expandBtn = document.createElement("button");
    expandBtn.type = "button";
    expandBtn.className = "notes-expand-btn";
    expandBtn.textContent = `顯示較早的 ${hiddenCount} 則批註（共 ${notes.length} 則）`;
    expandBtn.addEventListener("click", () => {
      state.notesExpanded = true;
      renderNotes();
    });
    els.notesList.appendChild(expandBtn);
  }

  visibleNotes.forEach((note) => {
    const color = VALID_NOTE_COLORS.has(note.color)
      ? note.color
      : DEFAULT_NOTE_COLOR_BY_AUTHOR[note.author] || "rose";
    const card = document.createElement("article");
    card.className = `note-card ink-${color}`;

    const head = document.createElement("div");
    head.className = "note-card-head";

    const meta = document.createElement("div");
    meta.className = "note-card-meta";

    const authorSpan = document.createElement("span");
    authorSpan.className = "note-author-name";
    authorSpan.textContent = note.author || "yuen";
    meta.appendChild(authorSpan);

    if (note.date) {
      const dateSpan = document.createElement("span");
      dateSpan.textContent = `· ${note.date}`;
      meta.appendChild(dateSpan);
    }

    const yearsTag = computeYearsLaterLabel(state.selectedDate, note.date);
    if (yearsTag) {
      const tagSpan = document.createElement("span");
      tagSpan.className = "note-years-tag";
      tagSpan.textContent = yearsTag;
      meta.appendChild(tagSpan);
    }

    const actions = document.createElement("div");
    actions.className = "note-card-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "note-mini-btn";
    editBtn.textContent = "編輯";
    editBtn.addEventListener("click", () => openNoteComposer(note));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "note-mini-btn danger";
    delBtn.textContent = "刪除";
    delBtn.addEventListener("click", () => deleteNoteById(note.id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    head.appendChild(meta);
    head.appendChild(actions);

    const body = document.createElement("div");
    body.className = "note-card-body";
    body.textContent = note.text;

    card.appendChild(head);
    card.appendChild(body);
    els.notesList.appendChild(card);
  });
}

async function upsertNoteFromComposer(e) {
  if (e) e.preventDefault();
  const text = els.noteComposerInput.value.trim();
  if (!text) return;

  const existingEntry = state.entries[state.selectedDate];
  const nextNotes = existingEntry && Array.isArray(existingEntry.notes)
    ? [...existingEntry.notes]
    : [];

  if (state.editingNoteId) {
    const idx = nextNotes.findIndex((n) => n.id === state.editingNoteId);
    if (idx !== -1) {
      nextNotes[idx] = {
        ...nextNotes[idx],
        author: state.noteComposerAuthor,
        color: state.noteComposerColor,
        text,
      };
    }
  } else {
    const newNoteId = `n_${Date.now().toString(36)}`;
    nextNotes.push({
      id: newNoteId,
      author: state.noteComposerAuthor,
      date: todayKey(),
      color: state.noteComposerColor,
      text,
    });
    // 本機剛寫完的註解標記為已讀，避免自己通知自己
    markNotesSeen(state.deviceOwner, [newNoteId]);
    markNotesSeen(state.currentUser, [newNoteId]);
    state.notesExpanded = true;
  }

  // 更新記憶體中的 notes 並立即儲存整篇日記
  state.entries[state.selectedDate] = {
    date: state.selectedDate,
    content: els.entryContent.value,
    notes: nextNotes,
    stickies: existingEntry && Array.isArray(existingEntry.stickies) ? existingEntry.stickies : [],
    updatedAt: existingEntry ? existingEntry.updatedAt : "",
    sha: existingEntry ? existingEntry.sha : null,
    filePath: existingEntry ? existingEntry.filePath : null,
    isLegacyRoot: existingEntry ? Boolean(existingEntry.isLegacyRoot) : false,
  };

  closeNoteComposer();
  renderNotes();
  await saveCurrentEntry();
}

async function deleteNoteById(noteId) {
  const existingEntry = state.entries[state.selectedDate];
  if (!existingEntry || !Array.isArray(existingEntry.notes)) return;
  if (!confirm("確定要刪除這則註解嗎？")) return;

  const nextNotes = existingEntry.notes.filter((n) => n.id !== noteId);
  const existingStickies = Array.isArray(existingEntry.stickies) ? existingEntry.stickies : [];
  state.entries[state.selectedDate] = {
    ...existingEntry,
    content: els.entryContent.value,
    notes: nextNotes,
    stickies: existingStickies,
  };
  renderNotes();
  if (!els.entryContent.value.trim() && nextNotes.length === 0 && existingStickies.length === 0) {
    await deleteCurrentEntry();
  } else {
    await saveCurrentEntry();
  }
}

// ---------- 右側當頁便利貼 ----------
function getStickiesForSelectedDate() {
  const entry = state.entries[state.selectedDate];
  return entry && Array.isArray(entry.stickies) ? entry.stickies : [];
}

function updateStickyComposerUI() {
  els.stickySwatches.forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.color === state.stickyComposerColor);
  });
  els.stickyComposerInput.className = `sticky-composer-textarea sn-${state.stickyComposerColor}`;
  els.submitStickyBtn.textContent = state.editingStickyId ? "更新便利貼" : "貼上便利貼";
}

function openStickyComposer(editSticky = null) {
  if (editSticky) {
    state.editingStickyId = editSticky.id;
    state.stickyComposerColor = VALID_STICKY_COLORS.has(editSticky.color)
      ? editSticky.color
      : "yellow";
    els.stickyComposerInput.value = editSticky.text || "";
  } else {
    state.editingStickyId = null;
    const count = getStickiesForSelectedDate().length;
    const cycle = ["yellow", "mint", "pink"];
    state.stickyComposerColor = cycle[count % cycle.length];
    els.stickyComposerInput.value = "";
  }
  updateStickyComposerUI();
  els.stickyComposer.classList.remove("hidden");
  setTimeout(() => els.stickyComposerInput.focus(), 40);
}

function closeStickyComposer() {
  state.editingStickyId = null;
  els.stickyComposer.classList.add("hidden");
  els.stickyComposerInput.value = "";
}

function renderStickies() {
  const stickies = getStickiesForSelectedDate();
  els.stickiesCountBadge.textContent = `${stickies.length} 張`;
  els.stickiesList.innerHTML = "";

  if (stickies.length === 0) {
    return;
  }

  stickies.forEach((sticky) => {
    const color = VALID_STICKY_COLORS.has(sticky.color) ? sticky.color : "yellow";
    const chars = countChars(sticky.text);
    const lineBreaks = (sticky.text.match(/\n/g) || []).length;
    const isLong = chars > STICKY_COLLAPSE_CHARS || lineBreaks >= 5;
    const isExpanded = state.expandedStickyIds.has(sticky.id);

    const card = document.createElement("article");
    card.className = `sticky-card sn-${color}`;

    const body = document.createElement("div");
    body.className = isLong && !isExpanded ? "sticky-card-body clamped" : "sticky-card-body";
    body.textContent = sticky.text;

    const footer = document.createElement("div");
    footer.className = "sticky-card-footer";

    if (isLong) {
      const expandBtn = document.createElement("button");
      expandBtn.type = "button";
      expandBtn.className = "sticky-expand-btn";
      expandBtn.textContent = isExpanded ? "收合" : `展開全文（${chars} 字）`;
      expandBtn.addEventListener("click", () => {
        if (state.expandedStickyIds.has(sticky.id)) {
          state.expandedStickyIds.delete(sticky.id);
        } else {
          state.expandedStickyIds.add(sticky.id);
        }
        renderStickies();
      });
      footer.appendChild(expandBtn);
    } else {
      const countSpan = document.createElement("span");
      countSpan.style.opacity = "0.75";
      countSpan.textContent = `${chars} 字`;
      footer.appendChild(countSpan);
    }

    const actions = document.createElement("div");
    actions.className = "sticky-card-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "sticky-mini-btn";
    editBtn.textContent = "編輯";
    editBtn.addEventListener("click", () => openStickyComposer(sticky));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "sticky-mini-btn";
    delBtn.textContent = "刪除";
    delBtn.addEventListener("click", () => deleteStickyById(sticky.id));

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    footer.appendChild(actions);

    card.appendChild(body);
    card.appendChild(footer);
    els.stickiesList.appendChild(card);
  });
}

async function upsertStickyFromComposer(e) {
  if (e) e.preventDefault();
  const text = els.stickyComposerInput.value.trim();
  if (!text) return;

  const existingEntry = state.entries[state.selectedDate];
  const nextStickies =
    existingEntry && Array.isArray(existingEntry.stickies)
      ? [...existingEntry.stickies]
      : [];

  let savedId = state.editingStickyId;
  if (state.editingStickyId) {
    const idx = nextStickies.findIndex((s) => s.id === state.editingStickyId);
    if (idx !== -1) {
      nextStickies[idx] = {
        ...nextStickies[idx],
        color: state.stickyComposerColor,
        text,
      };
    }
  } else {
    savedId = `s_${Date.now().toString(36)}`;
    nextStickies.push({
      id: savedId,
      color: state.stickyComposerColor,
      text,
    });
  }

  state.expandedStickyIds.add(savedId);

  state.entries[state.selectedDate] = {
    date: state.selectedDate,
    content: els.entryContent.value,
    notes: existingEntry && Array.isArray(existingEntry.notes) ? existingEntry.notes : [],
    stickies: nextStickies,
    updatedAt: existingEntry ? existingEntry.updatedAt : "",
    sha: existingEntry ? existingEntry.sha : null,
    filePath: existingEntry ? existingEntry.filePath : null,
    isLegacyRoot: existingEntry ? Boolean(existingEntry.isLegacyRoot) : false,
  };

  closeStickyComposer();
  renderStickies();
  await saveCurrentEntry();
}

async function deleteStickyById(stickyId) {
  const existingEntry = state.entries[state.selectedDate];
  if (!existingEntry || !Array.isArray(existingEntry.stickies)) return;
  if (!confirm("確定要撕掉這張便利貼嗎？")) return;

  const nextStickies = existingEntry.stickies.filter((s) => s.id !== stickyId);
  const existingNotes = Array.isArray(existingEntry.notes) ? existingEntry.notes : [];
  state.entries[state.selectedDate] = {
    ...existingEntry,
    content: els.entryContent.value,
    notes: existingNotes,
    stickies: nextStickies,
  };
  renderStickies();
  if (!els.entryContent.value.trim() && existingNotes.length === 0 && nextStickies.length === 0) {
    await deleteCurrentEntry();
  } else {
    await saveCurrentEntry();
  }
}

function updateWordCount() {
  const count = countChars(els.entryContent.value);
  els.wordCount.textContent = `${count} 字`;
}

// ---------- 3D 筆記本翻頁動畫 ----------
function buildPaperSnapshotData() {
  return {
    heading: els.selectedDateHeading.textContent || "",
    sub: els.selectedDateSub.textContent || "",
    content: els.entryContent.value || "",
    placeholder: els.entryContent.placeholder || "",
    wordCount: els.wordCount.textContent || "",
    scrollTop: els.entryContent.scrollTop || 0,
  };
}

function createFlipSheetElement(snapshot, extraClass) {
  const sheet = document.createElement("div");
  sheet.className = `paper-flip-sheet ${extraClass}`;

  const topbar = document.createElement("div");
  topbar.className = "flip-topbar";

  const heading = document.createElement("div");
  heading.className = "date-heading";
  heading.textContent = snapshot.heading;

  const sub = document.createElement("div");
  sub.className = "date-sub";
  sub.textContent = snapshot.sub;

  topbar.appendChild(heading);
  topbar.appendChild(sub);

  const body = document.createElement("div");
  body.className = snapshot.content ? "flip-body" : "flip-body empty";
  body.textContent = snapshot.content || snapshot.placeholder;

  const footer = document.createElement("div");
  footer.className = "flip-footer";

  const wc = document.createElement("span");
  wc.textContent = snapshot.wordCount;
  footer.appendChild(wc);

  sheet.appendChild(topbar);
  sheet.appendChild(body);
  sheet.appendChild(footer);

  if (snapshot.scrollTop) {
    requestAnimationFrame(() => {
      body.scrollTop = snapshot.scrollTop;
    });
  }

  return sheet;
}

function clearPageFlip() {
  if (state.flipRafId !== null) {
    cancelAnimationFrame(state.flipRafId);
    state.flipRafId = null;
  }
  els.paperFlipLayer.innerHTML = "";
}

// 半平面多邊形裁切（Sutherland–Hodgman）：計算摺線兩側的精確紙張形狀
function clipHalfPlane(poly, mx, my, nx, ny, keepNegative) {
  const out = [];
  const sign = keepNegative ? -1 : 1;
  const len = poly.length;
  for (let i = 0; i < len; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % len];
    const da = ((a[0] - mx) * nx + (a[1] - my) * ny) * sign;
    const db = ((b[0] - mx) * nx + (b[1] - my) * ny) * sign;
    const inA = da >= -1e-6;
    const inB = db >= -1e-6;
    if (inA && inB) {
      out.push(b);
    } else if (inA && !inB) {
      const ratio = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio]);
    } else if (!inA && inB) {
      const ratio = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio]);
      out.push(b);
    }
  }
  return out;
}

function reflectPolygon(poly, mx, my, nx, ny) {
  return poly.map(([x, y]) => {
    const d = (x - mx) * nx + (y - my) * ny;
    return [x - 2 * d * nx, y - 2 * d * ny];
  });
}

function toCssPolygon(poly) {
  if (!poly || poly.length < 3) return "polygon(0 0, 0 0, 0 0)";
  return `polygon(${poly.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
}

function toSvgPoints(poly) {
  if (!poly || poly.length < 3) return "";
  return poly.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

function createCurlSvgOverlay(W, H) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "curl-svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const defs = document.createElementNS(ns, "defs");

  // 限制底頁陰影在紙張圓角範圍內
  const pageClip = document.createElementNS(ns, "clipPath");
  pageClip.setAttribute("id", "curlPageClip");
  const clipRect = document.createElementNS(ns, "rect");
  clipRect.setAttribute("x", "0");
  clipRect.setAttribute("y", "0");
  clipRect.setAttribute("width", String(W));
  clipRect.setAttribute("height", String(H));
  clipRect.setAttribute("rx", "14");
  clipRect.setAttribute("ry", "14");
  pageClip.appendChild(clipRect);
  defs.appendChild(pageClip);

  // 紙背圓弧反光漸層（Cylinder Curl Highlight）
  const backGrad = document.createElementNS(ns, "linearGradient");
  backGrad.setAttribute("id", "curlBackGrad");
  backGrad.setAttribute("gradientUnits", "userSpaceOnUse");
  [
    ["0%", "var(--curl-back-0)"],
    ["14%", "var(--curl-back-1)"],
    ["34%", "var(--curl-back-highlight)"],
    ["62%", "var(--curl-back-2)"],
    ["100%", "var(--curl-back-tip)"],
  ].forEach(([offset, color]) => {
    const stop = document.createElementNS(ns, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    backGrad.appendChild(stop);
  });
  defs.appendChild(backGrad);

  // 投射到底頁上的柔焦陰影
  const shadowGrad = document.createElementNS(ns, "linearGradient");
  shadowGrad.setAttribute("id", "curlShadowGrad");
  shadowGrad.setAttribute("gradientUnits", "userSpaceOnUse");
  [
    ["0%", "var(--curl-shadow-strong)", "1"],
    ["42%", "var(--curl-shadow-mid)", "1"],
    ["100%", "var(--curl-shadow-mid)", "0"],
  ].forEach(([offset, color, opacity]) => {
    const stop = document.createElementNS(ns, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    stop.setAttribute("stop-opacity", opacity);
    shadowGrad.appendChild(stop);
  });
  defs.appendChild(shadowGrad);

  svg.appendChild(defs);

  const shadowPoly = document.createElementNS(ns, "polygon");
  shadowPoly.setAttribute("fill", "url(#curlShadowGrad)");
  shadowPoly.setAttribute("clip-path", "url(#curlPageClip)");

  const backPoly = document.createElementNS(ns, "polygon");
  backPoly.setAttribute("class", "curl-back-poly");
  backPoly.setAttribute("fill", "url(#curlBackGrad)");
  backPoly.setAttribute("stroke", "var(--curl-back-stroke)");
  backPoly.setAttribute("stroke-width", "1");

  svg.appendChild(shadowPoly);
  svg.appendChild(backPoly);

  return { svg, backGrad, shadowGrad, shadowPoly, backPoly };
}

function playPageFlip(direction, prevSnapshot, nextSnapshot) {
  if (!direction) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  clearPageFlip();

  const rect = els.paperSheet.getBoundingClientRect();
  const W = rect.width;
  const H = rect.height;
  if (W < 40 || H < 40) return;

  // 往後翻：舊頁在上方從右下捲向左側，露出底下的真實新頁
  // 往前翻：舊頁暫時墊底，新頁從左側捲開平滑蓋回右下角
  let frontSheet;
  if (direction === "next") {
    frontSheet = createFlipSheetElement(prevSnapshot, "paper-front-curl");
    els.paperFlipLayer.appendChild(frontSheet);
  } else {
    const underSheet = createFlipSheetElement(prevSnapshot, "paper-under-sheet");
    frontSheet = createFlipSheetElement(nextSnapshot, "paper-front-curl");
    els.paperFlipLayer.appendChild(underSheet);
    els.paperFlipLayer.appendChild(frontSheet);
  }

  const curlOverlay = createCurlSvgOverlay(W, H);
  els.paperFlipLayer.appendChild(curlOverlay.svg);

  const pageRect = [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];

  const duration = 520;
  const startTime = performance.now();

  function renderFrame(now) {
    const rawT = Math.min(1, (now - startTime) / duration);
    // 啟動瞬間俐落掀起紙角，後半段絲滑落定
    const eased = 1 - Math.pow(1 - rawT, 1.75);
    const p = direction === "next" ? eased : 1 - eased;

    // 手指拉動右下角 (W, H) 的自然弧線軌跡
    const px = W - p * (2.06 * W);
    const liftArc = Math.sin(Math.PI * p) * (0.34 * H) * (1 - 0.3 * p);
    const py = H - liftArc - 2 * Math.max(0.002, p);

    const dx = W - px;
    const dy = H - py;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const mx = (W + px) / 2;
    const my = (H + py) / 2;

    const frontPoly = clipHalfPlane(pageRect, mx, my, nx, ny, true);
    const peeledPoly = clipHalfPlane(pageRect, mx, my, nx, ny, false);
    const reflectedBack = reflectPolygon(peeledPoly, mx, my, nx, ny);

    // 1. 動態斜切正面紙頁
    frontSheet.style.clipPath = toCssPolygon(frontPoly);

    // 2. 更新紙背圓柱弧面漸層（從摺線往捲角尖端）
    const tipDist = dist / 2;
    const curlRadius = Math.min(tipDist, Math.max(68, W * 0.22));
    curlOverlay.backGrad.setAttribute("x1", mx.toFixed(1));
    curlOverlay.backGrad.setAttribute("y1", my.toFixed(1));
    curlOverlay.backGrad.setAttribute("x2", (mx - nx * curlRadius).toFixed(1));
    curlOverlay.backGrad.setAttribute("y2", (my - ny * curlRadius).toFixed(1));

    // 3. 更新底頁柔焦投射陰影（從摺線往揭開區域）
    const shadowWidth = Math.min(tipDist * 0.9, 84);
    curlOverlay.shadowGrad.setAttribute("x1", mx.toFixed(1));
    curlOverlay.shadowGrad.setAttribute("y1", my.toFixed(1));
    curlOverlay.shadowGrad.setAttribute("x2", (mx + nx * shadowWidth).toFixed(1));
    curlOverlay.shadowGrad.setAttribute("y2", (my + ny * shadowWidth).toFixed(1));

    curlOverlay.shadowPoly.setAttribute("points", toSvgPoints(peeledPoly));
    curlOverlay.backPoly.setAttribute("points", toSvgPoints(reflectedBack));

    // 尾聲平滑淡出避免邊緣閃動
    const edgeFade = p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
    const startFade = p < 0.04 ? p / 0.04 : 1;
    curlOverlay.svg.style.opacity = String(Math.min(edgeFade, startFade));

    if (rawT < 1) {
      state.flipRafId = requestAnimationFrame(renderFrame);
    } else {
      clearPageFlip();
    }
  }

  state.flipRafId = requestAnimationFrame(renderFrame);
}

// ---------- 選擇日期與儲存 ----------
function selectDate(dateStr, options = {}) {
  const prevDate = state.selectedDate;
  const shouldAnimate =
    options.animate !== false &&
    state.view === "write" &&
    dateStr !== prevDate;
  const direction = shouldAnimate
    ? dateStr > prevDate
      ? "next"
      : "prev"
    : null;
  const prevSnapshot = direction ? buildPaperSnapshotData() : null;

  if (state.dirty) {
    saveCurrentEntry();
  }
  state.selectedDate = dateStr;
  const d = parseDateKey(dateStr);
  state.calendarYear = d.getFullYear();
  state.calendarMonth = d.getMonth();
  renderCalendar();
  renderEditor();

  if (direction && prevSnapshot) {
    const nextSnapshot = buildPaperSnapshotData();
    playPageFlip(direction, prevSnapshot, nextSnapshot);
  }
}

async function saveCurrentEntry() {
  clearTimeout(state.autoSaveTimer);
  if (state.loading) return;
  const content = els.entryContent.value;
  const targetDate = state.selectedDate;
  const targetUser = state.currentUser;
  const existing = state.entries[targetDate];
  const notes = existing && Array.isArray(existing.notes) ? existing.notes : [];
  const stickies = existing && Array.isArray(existing.stickies) ? existing.stickies : [];

  if (!content.trim() && notes.length === 0 && stickies.length === 0) {
    els.saveStatus.textContent = "尚無內容";
    state.dirty = false;
    return;
  }

  const entry = {
    date: targetDate,
    content,
    notes,
    stickies,
    updatedAt: new Date().toISOString(),
    sha: existing ? existing.sha : null,
    filePath: existing ? existing.filePath : null,
    isLegacyRoot: existing ? Boolean(existing.isLegacyRoot) : false,
  };

  els.saveStatus.textContent = "儲存中...";

  try {
    if (state.config.mode === "github") {
      const savedMeta = await saveEntryToGitHub(state.config, targetUser, entry);
      entry.sha = savedMeta.sha;
      entry.filePath = savedMeta.filePath;
      entry.isLegacyRoot = savedMeta.isLegacyRoot;
    }
    if (state.currentUser === targetUser) {
      state.entries[targetDate] = entry;
      if (state.config.mode === "local") {
        saveLocalEntries();
      }
      state.aiDiaryCache = null;
      state.dirty = false;
      els.saveStatus.textContent = "已儲存";
      els.deleteEntryBtn.classList.remove("hidden");
      renderCalendar();
    }
  } catch (err) {
    els.saveStatus.textContent = `儲存失敗：${err.message}`;
  }
}

async function deleteCurrentEntry() {
  const entry = state.entries[state.selectedDate];
  if (!entry) return;
  if (!confirm(`確定要刪除 ${state.currentUser} 在 ${state.selectedDate} 的日記嗎？`)) return;

  els.saveStatus.textContent = "刪除中...";
  try {
    if (state.config.mode === "github") {
      await deleteEntryFromGitHub(state.config, state.currentUser, entry);
    }
    delete state.entries[state.selectedDate];
    state.aiDiaryCache = null;
    if (state.config.mode === "local") {
      saveLocalEntries();
    }
    renderEditor();
    renderCalendar();
  } catch (err) {
    els.saveStatus.textContent = `刪除失敗：${err.message}`;
  }
}

function scheduleAutoSave() {
  state.dirty = true;
  els.saveStatus.textContent = "未儲存（停筆 10 秒後自動儲存）";
  updateWordCount();
  clearTimeout(state.autoSaveTimer);
  const delay = 10000;
  state.autoSaveTimer = setTimeout(() => {
    saveCurrentEntry();
  }, delay);
}

// ---------- 統計與搜尋 ----------
function renderStats() {
  const dates = Object.keys(state.entries);
  const totalWords = dates.reduce(
    (sum, k) => sum + countChars(state.entries[k].content),
    0
  );

  els.statTotalEntries.textContent = dates.length;
  els.statTotalWords.textContent = totalWords.toLocaleString("zh-TW");

  // 年份下拉選單
  const yearsSet = new Set([new Date().getFullYear()]);
  dates.forEach((d) => yearsSet.add(Number(d.slice(0, 4))));
  const years = Array.from(yearsSet).sort((a, b) => b - a);
  if (!years.includes(state.statsYear)) state.statsYear = years[0];

  els.statsYearSelect.innerHTML = years
    .map((y) => `<option value="${y}" ${y === state.statsYear ? "selected" : ""}>${y} 年</option>`)
    .join("");

  renderMonthlySummary();
  renderHeatmap(state.statsYear);
  renderSearchResults();
}

// ---------- 每月小結 ----------
function renderMonthlySummary() {
  const monthCounts = {};
  Object.keys(state.entries).forEach((d) => {
    const ym = d.slice(0, 7);
    monthCounts[ym] = (monthCounts[ym] || 0) + 1;
  });
  Object.keys(state.summaries).forEach((ym) => {
    if (!monthCounts[ym]) monthCounts[ym] = 0;
  });

  const currentYm = todayKey().slice(0, 7);
  if (!(currentYm in monthCounts)) monthCounts[currentYm] = 0;

  const months = Object.keys(monthCounts).sort().reverse();
  if (!months.includes(state.summaryYm)) {
    state.summaryYm = months[0];
  }

  els.summaryMonthSelect.innerHTML = months
    .map((ym) => {
      const [y, m] = ym.split("-");
      const count = monthCounts[ym] || 0;
      const hasSaved = Boolean(state.summaries[ym]?.text);
      const tag = hasSaved ? " ✉️" : "";
      return `<option value="${ym}" ${ym === state.summaryYm ? "selected" : ""}>${y}年${Number(m)}月 (${count}篇)${tag}</option>`;
    })
    .join("");

  const ym = state.summaryYm;
  const count = monthCounts[ym] || 0;
  const saved = state.summaries[ym];
  const [y, m] = ym.split("-");
  els.summaryMetaText.textContent = `${y} 年 ${Number(m)} 月 · ${state.currentUser}（${count} 篇日記）`;

  els.generateSummaryBtn.disabled = state.summaryBusy;
  if (state.summaryBusy) {
    els.generateSummaryBtn.textContent = "撰寫中...";
    els.monthlySummaryBody.innerHTML =
      '<div class="monthly-summary-empty">正在閱讀這個月的日記並整理每月小結...</div>';
    return;
  }

  if (saved && saved.text) {
    els.generateSummaryBtn.textContent = "🔄 重新生成";
    els.monthlySummaryBody.innerHTML = formatAiReplyHtml(saved.text);
  } else {
    els.generateSummaryBtn.textContent = "✨ 生成小結";
    els.monthlySummaryBody.innerHTML =
      count > 0
        ? `<div class="monthly-summary-empty">還沒有生成 ${y} 年 ${Number(m)} 月的小結，點右上角「✨ 生成小結」讓 Gemini 幫你寫一封這個月的回顧信。</div>`
        : `<div class="monthly-summary-empty">${y} 年 ${Number(m)} 月目前還沒有日記。</div>`;
  }
}

async function generateMonthlySummary() {
  if (state.summaryBusy) return;
  const ym = state.summaryYm;
  const monthDates = Object.keys(state.entries)
    .filter((d) => d.startsWith(ym))
    .sort();

  if (monthDates.length === 0) {
    showToast("這個月份目前還沒有日記可以小結。");
    return;
  }

  const apiKey = (state.aiConfig.apiKey || "").trim();
  if (!apiKey) {
    showToast("請先到 ⚙️ 設定填入 Gemini API Key");
    openSettingsModal();
    return;
  }

  const [y, m] = ym.split("-");
  const monthEntriesText = monthDates
    .map((d) => {
      const e = state.entries[d];
      const notesPart =
        Array.isArray(e.notes) && e.notes.length > 0
          ? "\n" +
            e.notes
              .map((n) => `[批註 | ${n.author} | ${n.date || ""}] ${n.text}`)
              .join("\n")
          : "";
      const stickiesPart =
        Array.isArray(e.stickies) && e.stickies.length > 0
          ? "\n" + e.stickies.map((s) => `[便利貼] ${s.text}`).join("\n")
          : "";
      return `[${d}]\n${(e.content || "").trim()}${notesPart}${stickiesPart}`;
    })
    .join("\n\n");

  const model = state.aiConfig.model || DEFAULT_GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  state.summaryBusy = true;
  renderMonthlySummary();

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: [
                "你是一位溫暖、細膩且克制的日記回顧作者，請一律使用繁體中文，語氣像朋友寫給日記主人的手寫短箋，避免制式報告口吻。",
                "結構建議：",
                "1. 先用 2～3 句溫柔概括這個月的整體生活節奏與心情變化。",
                "2. 挑出 2～4 個最值得記住的片段，每段開頭附上該天精確日期（YYYY-MM-DD 格式）。",
                "3. 最後用一句溫暖的短句作結。總字數控制在 180～280 字左右，嚴格忠於日記原文不捏造。",
              ].join("\n"),
            },
          ],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `請幫 ${state.currentUser} 寫一封 ${y} 年 ${Number(m)} 月的每月小結（共 ${monthDates.length} 篇日記）：\n\n${monthEntriesText}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.5 },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status}`);
    }
    const summaryText = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .trim();
    if (!summaryText) throw new Error("Gemini 沒有回傳內容");

    let savedSha = state.summaries[ym]?.sha || null;
    if (state.config.mode === "github") {
      savedSha = await saveMonthlySummaryToGitHub(
        state.config,
        state.currentUser,
        ym,
        summaryText,
        savedSha
      );
    }

    state.summaries[ym] = { ym, text: summaryText, sha: savedSha };
    if (state.config.mode === "local") {
      saveLocalSummaries();
    }
    showToast(`✨ 已完成並保存 ${y} 年 ${Number(m)} 月小結`);
  } catch (err) {
    showToast(`生成小結失敗：${err.message}`, 4500);
  } finally {
    state.summaryBusy = false;
    renderMonthlySummary();
  }
}

function renderHeatmap(year) {
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  const startOffset = start.getDay();

  const frag = document.createDocumentFragment();
  for (let i = 0; i < startOffset; i++) {
    const spacer = document.createElement("div");
    frag.appendChild(spacer);
  }

  let yearEntries = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = formatDateKey(d);
    const entry = state.entries[key];
    const words = entry ? countChars(entry.content) : 0;
    if (entry) yearEntries++;

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "heat-cell";
    if (words > 0) {
      if (words >= 300) cell.classList.add("lvl-3");
      else if (words >= 100) cell.classList.add("lvl-2");
      else cell.classList.add("lvl-1");
    }
    cell.title = entry ? `${key} · ${words} 字` : `${key} · 無記錄`;
    cell.addEventListener("click", () => {
      switchView("write");
      selectDate(key);
    });
    frag.appendChild(cell);
  }

  els.heatmapGrid.innerHTML = "";
  els.heatmapGrid.appendChild(frag);
  els.yearSummaryText.textContent = `${year} 年共寫了 ${yearEntries} 天`;
}

function highlightMatchHtml(text, query) {
  const safe = escapeHtml(text || "");
  if (!query) return safe;
  const escapedQ = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${escapedQ})`, "gi"), '<mark class="search-hit">$1</mark>');
}

function renderSearchResults() {
  const q = els.searchInput.value.trim().toLowerCase();
  const filter = state.searchFilter || "all";
  const allDates = Object.keys(state.entries).sort().reverse();

  const matches = allDates.filter((d) => {
    const e = state.entries[d];
    const notes = Array.isArray(e.notes) ? e.notes : [];
    const stickies = Array.isArray(e.stickies) ? e.stickies : [];

    // 1. 類別篩選條件
    if (filter === "has-notes" && notes.length === 0) return false;
    if (filter === "notes-yayun" && !notes.some((n) => n.author === "yayun")) return false;
    if (filter === "notes-yuen" && !notes.some((n) => n.author === "yuen")) return false;
    if (filter === "has-stickies" && stickies.length === 0) return false;

    // 2. 關鍵字條件
    if (!q) return true;
    const notesHit = notes.some(
      (n) =>
        (n.text || "").toLowerCase().includes(q) ||
        (n.author || "").toLowerCase().includes(q)
    );
    const stickiesHit = stickies.some((s) =>
      (s.text || "").toLowerCase().includes(q)
    );
    return (
      d.includes(q) ||
      (e.content || "").toLowerCase().includes(q) ||
      notesHit ||
      stickiesHit
    );
  });

  const filterLabels = {
    all: "",
    "has-notes": "有批註",
    "notes-yayun": "yayun 批註",
    "notes-yuen": "yuen 批註",
    "has-stickies": "有便利貼",
  };
  const fLabel = filterLabels[filter] || "";
  if (q && fLabel) {
    els.searchCountText.textContent = `「${fLabel}」中符合「${q}」共 ${matches.length} 篇`;
  } else if (q) {
    els.searchCountText.textContent = `找到 ${matches.length} 篇符合「${q}」的日記`;
  } else if (fLabel) {
    els.searchCountText.textContent = `「${fLabel}」共 ${matches.length} 篇`;
  } else {
    els.searchCountText.textContent = `共 ${matches.length} 篇日記`;
  }

  els.searchResults.innerHTML = "";
  if (matches.length === 0) {
    const empty = document.createElement("div");
    empty.className = "muted-text";
    empty.style.fontSize = "0.86rem";
    empty.textContent = "沒有符合條件的日記。";
    els.searchResults.appendChild(empty);
    return;
  }

  matches.slice(0, 60).forEach((d) => {
    const e = state.entries[d];
    const notes = Array.isArray(e.notes) ? e.notes : [];
    const stickies = Array.isArray(e.stickies) ? e.stickies : [];

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "search-item";

    const metaParts = [`${countChars(e.content)} 字`];
    if (notes.length > 0) metaParts.push(`✏️ ${notes.length} 則批註`);
    if (stickies.length > 0) metaParts.push(`📌 ${stickies.length} 張便利貼`);

    btn.innerHTML = `
      <div class="search-item-head">
        <span>${highlightMatchHtml(d, q)}</span>
        <span>${metaParts.join(" · ")}</span>
      </div>
      <div class="search-item-snippet"></div>
    `;
    btn.querySelector(".search-item-snippet").innerHTML = highlightMatchHtml(
      e.content || "（無正文）",
      q
    );

    // 若篩選批註／便利貼，或關鍵字命中其中內容，直接秀出預覽片段
    const extras = document.createElement("div");
    extras.className = "search-item-extras";

    const showNotes =
      filter === "has-notes" ||
      filter === "notes-yayun" ||
      filter === "notes-yuen" ||
      (q && notes.some((n) => (n.text || "").toLowerCase().includes(q)));

    if (showNotes && notes.length > 0) {
      const relevantNotes = notes.filter((n) => {
        if (filter === "notes-yayun" && n.author !== "yayun") return false;
        if (filter === "notes-yuen" && n.author !== "yuen") return false;
        if (q && !(n.text || "").toLowerCase().includes(q) && filter === "all") return false;
        return true;
      });
      relevantNotes.slice(0, 2).forEach((n) => {
        const color = VALID_NOTE_COLORS.has(n.color)
          ? n.color
          : DEFAULT_NOTE_COLOR_BY_AUTHOR[n.author] || "rose";
        const row = document.createElement("div");
        row.className = `search-note-preview ink-${color}`;
        const snippet = n.text.length > 80 ? `${n.text.slice(0, 80)}…` : n.text;
        row.innerHTML = `<strong>${escapeHtml(n.author)}</strong>${n.date ? ` (${escapeHtml(n.date)})` : ""}：${highlightMatchHtml(snippet, q)}`;
        extras.appendChild(row);
      });
    }

    const showStickies =
      filter === "has-stickies" ||
      (q && stickies.some((s) => (s.text || "").toLowerCase().includes(q)));

    if (showStickies && stickies.length > 0) {
      const relevantStickies = stickies.filter(
        (s) => !q || filter === "has-stickies" || (s.text || "").toLowerCase().includes(q)
      );
      relevantStickies.slice(0, 2).forEach((s) => {
        const color = VALID_STICKY_COLORS.has(s.color) ? s.color : "yellow";
        const row = document.createElement("div");
        row.className = `search-sticky-preview sn-${color}`;
        const snippet = s.text.length > 80 ? `${s.text.slice(0, 80)}…` : s.text;
        row.innerHTML = `📌 ${highlightMatchHtml(snippet, q)}`;
        extras.appendChild(row);
      });
    }

    if (extras.children.length > 0) {
      btn.appendChild(extras);
    }

    btn.addEventListener("click", () => {
      switchView("write");
      selectDate(d);
    });
    els.searchResults.appendChild(btn);
  });
}

function exportYearMarkdown() {
  const yearStr = String(state.statsYear);
  const dates = Object.keys(state.entries)
    .filter((d) => d.startsWith(yearStr))
    .sort();

  if (dates.length === 0) {
    alert(`${yearStr} 年目前沒有可匯出的日記。`);
    return;
  }

  const combined = dates
    .map((d) => {
      const e = state.entries[d];
      const notesText =
        Array.isArray(e.notes) && e.notes.length > 0
          ? "\n\n" +
            e.notes
              .map((n) => `> [${n.author} · ${n.date || ""} 批註] ${n.text}`)
              .join("\n>\n")
          : "";
      const stickiesText =
        Array.isArray(e.stickies) && e.stickies.length > 0
          ? "\n\n### 📌 便利貼\n" +
            e.stickies.map((s) => `- ${s.text.replace(/\n/g, "\n  ")}`).join("\n")
          : "";
      return `## ${e.date}\n\n${e.content || ""}${notesText}${stickiesText}`;
    })
    .join("\n\n---\n\n");

  const blob = new Blob([`# ${yearStr} 年日記合輯（${state.currentUser}）\n\n${combined}\n`], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `diary-${state.currentUser}-${yearStr}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- Gemini AI 日記問答 ----------
function escapeHtml(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAiReplyHtml(text) {
  let html = escapeHtml(text);
  // 粗體 **...**
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // 可點擊的日期標籤 YYYY-MM-DD（含 [YYYY-MM-DD]）
  html = html.replace(
    /\[?(\d{4}-\d{2}-\d{2})\]?/g,
    '<button type="button" class="ai-date-link" data-jump-date="$1">$1</button>'
  );
  html = html.replace(/\n/g, "<br>");
  return html;
}

async function fetchAllUsersEntriesForAI(forceRefresh = false) {
  if (!forceRefresh && state.aiDiaryCache) {
    return state.aiDiaryCache;
  }

  const allByUser = {};
  if (state.config.mode === "github" && state.config.owner && state.config.repo && state.config.token) {
    for (const u of USERS) {
      allByUser[u.id] = await fetchUserEntriesFromGitHub(state.config, u.id);
    }
  } else {
    const localAll = readLocalStoreAllUsers();
    for (const u of USERS) {
      allByUser[u.id] = localAll[u.id] || {};
    }
  }

  state.aiDiaryCache = allByUser;
  return allByUser;
}

function getAiSelectedRange() {
  const mode = state.aiRangeMode || "all";
  const today = todayKey();
  if (mode === "all") {
    return { from: null, to: null, label: "全部時間" };
  }
  if (mode === "30d") {
    const from = shiftDays(today, -30);
    return { from, to: today, label: `近 30 天（${from} ～ ${today}）` };
  }
  if (mode === "90d") {
    const from = shiftDays(today, -90);
    return { from, to: today, label: `近 3 個月（${from} ～ ${today}）` };
  }
  if (mode.startsWith("year:")) {
    const y = mode.slice(5);
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: `${y} 年` };
  }
  if (mode === "custom") {
    const from = state.aiRangeFrom || null;
    const to = state.aiRangeTo || null;
    if (!from && !to) return { from: null, to: null, label: "全部時間" };
    return { from, to, label: `${from || "最早"} ～ ${to || "最新"}` };
  }
  return { from: null, to: null, label: "全部時間" };
}

function renderAiRangeChips() {
  const yearsSet = new Set([new Date().getFullYear()]);
  Object.keys(state.entries).forEach((d) => yearsSet.add(Number(d.slice(0, 4))));
  if (state.aiDiaryCache) {
    USERS.forEach((u) => {
      Object.keys(state.aiDiaryCache[u.id] || {}).forEach((d) =>
        yearsSet.add(Number(d.slice(0, 4)))
      );
    });
  }
  const years = Array.from(yearsSet)
    .filter((y) => !Number.isNaN(y))
    .sort((a, b) => b - a);

  const options = [
    { id: "all", label: "全部時間" },
    { id: "30d", label: "近 30 天" },
    { id: "90d", label: "近 3 個月" },
    ...years.slice(0, 4).map((y) => ({ id: `year:${y}`, label: `${y} 年` })),
    { id: "custom", label: "自訂區間" },
  ];

  els.aiRangeChips.innerHTML = "";
  options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-chip${state.aiRangeMode === opt.id ? " active" : ""}`;
    btn.textContent = opt.label;
    btn.addEventListener("click", () => {
      state.aiRangeMode = opt.id;
      if (opt.id === "custom" && !state.aiRangeTo) {
        state.aiRangeTo = todayKey();
        els.aiRangeTo.value = state.aiRangeTo;
      }
      renderAiRangeChips();
    });
    els.aiRangeChips.appendChild(btn);
  });

  els.aiCustomRangeWrap.classList.toggle("hidden", state.aiRangeMode !== "custom");
  els.aiRangeFrom.value = state.aiRangeFrom || "";
  els.aiRangeTo.value = state.aiRangeTo || "";
}

function buildDiaryCorpusText(allByUser, range) {
  const sections = [];
  USERS.forEach((u) => {
    const map = allByUser[u.id] || {};
    const dates = Object.keys(map)
      .filter((d) => {
        if (range.from && d < range.from) return false;
        if (range.to && d > range.to) return false;
        return true;
      })
      .sort();
    if (dates.length === 0) {
      sections.push(`=== 使用者：${u.id}（此區間無日記）===`);
      return;
    }
    const entriesText = dates
      .map((d) => {
        const e = map[d];
        const notesPart =
          Array.isArray(e.notes) && e.notes.length > 0
            ? "\n" +
              e.notes
                .map((n) => `[批註 | 作者: ${n.author} | 日期: ${n.date || ""}] ${n.text}`)
                .join("\n")
            : "";
        const stickiesPart =
          Array.isArray(e.stickies) && e.stickies.length > 0
            ? "\n" +
              e.stickies
                .map((s) => `[當頁便利貼（補充事項）] ${s.text}`)
                .join("\n")
            : "";
        return `[${d}]\n${(e.content || "").trim()}${notesPart}${stickiesPart}`;
      })
      .join("\n\n");
    sections.push(`=== 使用者：${u.id}（共 ${dates.length} 篇）===\n${entriesText}`);
  });
  return sections.join("\n\n==============================\n\n");
}

function buildAiSystemInstruction(allByUser) {
  const range = getAiSelectedRange();
  const corpus = buildDiaryCorpusText(allByUser, range);
  const spouseMapping =
    state.deviceOwner === "yuen"
      ? "已知人物關係（確定事實，無需猜測）：yuen（先生／老公）與 yayun（太太／老婆）是夫妻。目前向你提問的人是 yuen，因此提問中的「我／自己」＝ yuen，「我老婆／太太／妻子／另一半」＝ yayun，「我們」＝ yuen 與 yayun 兩人。"
      : "已知人物關係（確定事實，無需猜測）：yuen（先生／老公）與 yayun（太太／老婆）是夫妻。目前向你提問的人是 yayun，因此提問中的「我／自己」＝ yayun，「我老公／先生／丈夫／另一半」＝ yuen，「我們」＝ yuen 與 yayun 兩人。";

  return [
    "你是一位細心、自然且溫暖的雙人日記助理，請一律使用繁體中文回答。",
    `今天日期是 ${todayKey()}。`,
    spouseMapping,
    `本次提供給你的日記日期範圍為：${range.label}。`,
    "回答規則：",
    "1. 依提問對象直接查閱對應的日記：問「我老婆／yayun」就直接以 yayun 的日記為主作答（並自然整合 yuen 日記裡的相關記錄）；問「我老公／yuen」就直接以 yuen 的日記為主；問「我們」或雙方互動就綜合兩人的日記回答。語氣要自然，不要說「在系統內另一位使用者的日記中…」這類生硬說法。",
    "2. 嚴格以提供的日記原文（含批註與便利貼）為依據，絕不憑空捏造日記裡沒寫過的事；若此日期範圍內確實沒有相關記錄，請老實告知並提醒可切換至「全部時間」。",
    "3. 若問題涉及次數統計（例如吵架幾次、吃拉麵幾次），請仔細通讀範圍內所有相關日期；若連續幾天都在描述同一件事，請合理合併去重並說明你的判斷。",
    "4. 回答時請附上每一筆依據的日期（使用 YYYY-MM-DD 格式）與簡短摘要，方便使用者點回原日記查看。",
    "",
    "以下是範圍內的完整日記內容：",
    corpus,
  ].join("\n");
}

async function callGeminiAPI(allByUser, conversationMessages) {
  const apiKey = (state.aiConfig.apiKey || "").trim();
  const model = state.aiConfig.model || DEFAULT_GEMINI_MODEL;
  if (!apiKey) {
    throw new Error("尚未設定 Gemini API Key，請先到右上角 ⚙️ 設定中填入。");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = conversationMessages
    .filter((m) => !m.isError)
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildAiSystemInstruction(allByUser) }],
      },
      contents,
      generationConfig: {
        temperature: 0.3,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    if (res.status === 429) {
      throw new Error(`請求過於頻繁或超過免費額度上限（429）：${errMsg}`);
    }
    throw new Error(`Gemini API 錯誤：${errMsg}`);
  }

  const reply = (data.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || "")
    .join("")
    .trim();

  if (!reply) {
    throw new Error("Gemini 沒有回傳內容，請稍後再試。");
  }
  return reply;
}

function renderAiMessages() {
  const hasKey = Boolean((state.aiConfig.apiKey || "").trim());
  els.aiNoKeyBanner.classList.toggle("hidden", hasKey);

  els.aiMessages.innerHTML = "";
  if (state.aiMessages.length === 0) {
    return;
  }

  state.aiMessages.forEach((msg) => {
    const wrap = document.createElement("div");
    wrap.className = `ai-msg ${msg.role}${msg.isError ? " error" : ""}`;

    const role = document.createElement("div");
    role.className = "ai-msg-role";
    role.textContent = msg.role === "user" ? "你" : "Gemini";

    const bubble = document.createElement("div");
    bubble.className = "ai-bubble";
    if (msg.role === "user") {
      bubble.textContent = msg.text;
    } else {
      bubble.innerHTML = formatAiReplyHtml(msg.text);
    }

    wrap.appendChild(role);
    wrap.appendChild(bubble);
    els.aiMessages.appendChild(wrap);
  });

  if (state.aiBusy) {
    const loading = document.createElement("div");
    loading.className = "ai-msg model";
    loading.innerHTML = `
      <div class="ai-msg-role">Gemini</div>
      <div class="ai-bubble muted-text">正在閱讀日記並思考中...</div>
    `;
    els.aiMessages.appendChild(loading);
  }

  els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
}

async function handleAiSubmit(e) {
  if (e) e.preventDefault();
  if (state.aiBusy) return;

  const question = els.aiInput.value.trim();
  if (!question) return;

  if (!(state.aiConfig.apiKey || "").trim()) {
    openSettingsModal();
    return;
  }

  els.aiInput.value = "";
  state.aiMessages.push({ role: "user", text: question });
  state.aiBusy = true;
  els.aiSendBtn.disabled = true;
  renderAiMessages();

  try {
    const allByUser = await fetchAllUsersEntriesForAI(false);
    const reply = await callGeminiAPI(allByUser, state.aiMessages);
    state.aiMessages.push({ role: "model", text: reply });
  } catch (err) {
    state.aiMessages.push({
      role: "model",
      text: err.message || "發生未知錯誤",
      isError: true,
    });
  } finally {
    state.aiBusy = false;
    els.aiSendBtn.disabled = false;
    renderAiMessages();
  }
}

async function jumpToDateFromAi(dateStr) {
  // 若目前使用者該天沒日記，但另一位使用者有，則自動切過去看
  if (!state.entries[dateStr] && state.aiDiaryCache) {
    const otherUser = USERS.find(
      (u) => u.id !== state.currentUser && state.aiDiaryCache[u.id]?.[dateStr]
    );
    if (otherUser) {
      await switchUser(otherUser.id);
    }
  }
  switchView("write");
  selectDate(dateStr, { animate: false });
}

// ---------- 視圖與彈窗 ----------
function switchView(viewName) {
  clearPageFlip();
  state.view = viewName;
  els.navTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewName);
  });
  els.viewWrite.classList.toggle("active", viewName === "write");
  els.viewStats.classList.toggle("active", viewName === "stats");
  els.viewAi.classList.toggle("active", viewName === "ai");

  if (viewName === "stats") {
    if (state.dirty) saveCurrentEntry();
    renderStats();
  } else if (viewName === "ai") {
    if (state.dirty) saveCurrentEntry();
    renderAiRangeChips();
    renderAiMessages();
  }
}

function updateMigrateButtonVisibility() {
  const legacyList = getLegacyRootEntries();
  const show =
    state.config.mode === "github" &&
    state.currentUser === LEGACY_ROOT_OWNER &&
    legacyList.length > 0;
  els.migrateLegacyBtn.classList.toggle("hidden", !show);
  if (show) {
    els.migrateLegacyBtn.textContent = `將 ${legacyList.length} 篇舊日記移至 ${LEGACY_ROOT_OWNER}/`;
  }
}

let toastTimer = null;
let lastGeneratedPairUrl = "";

function showToast(message, duration = 3500) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add("hidden");
  }, duration);
}

async function copyTextToClipboard(text, successMsg) {
  if (!text) {
    showToast("目前沒有可複製的內容");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch (_) {
    // 備援（部分非 HTTPS 環境）
    const tmp = document.createElement("textarea");
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand("copy");
    document.body.removeChild(tmp);
    showToast(successMsg);
  }
}

async function fetchAvailableGeminiModels(apiKey) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  const models = (data.models || [])
    .filter(
      (m) =>
        m.name &&
        m.name.startsWith("models/gemini-") &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("generateContent")
    )
    .map((m) => ({
      id: m.name.replace(/^models\//, ""),
      displayName: m.displayName || m.name.replace(/^models\//, ""),
    }))
    .filter((m) => !DEPRECATED_GEMINI_MODELS.has(m.id));
  return models;
}

function populateGeminiModelSelect(models, preferredId) {
  if (!models || models.length === 0) return;
  const current = preferredId || els.geminiModel.value || DEFAULT_GEMINI_MODEL;
  els.geminiModel.innerHTML = models
    .map(
      (m) =>
        `<option value="${escapeHtml(m.id)}" ${m.id === current ? "selected" : ""}>${escapeHtml(m.id)}</option>`
    )
    .join("");
  if (models.some((m) => m.id === current)) {
    els.geminiModel.value = current;
  } else if (models.some((m) => m.id === DEFAULT_GEMINI_MODEL)) {
    els.geminiModel.value = DEFAULT_GEMINI_MODEL;
  }
}

function ensureModelOptionExists(modelId) {
  if (!modelId) return;
  const exists = Array.from(els.geminiModel.options).some((o) => o.value === modelId);
  if (!exists) {
    const opt = document.createElement("option");
    opt.value = modelId;
    opt.textContent = modelId;
    els.geminiModel.appendChild(opt);
  }
  els.geminiModel.value = modelId;
}

let lastGeneratedEncUrl = "";
let lastGeneratedEncPin = "";
let encCountdownTimer = null;
let pendingEncryptedEnvelope = null;
let unlockCountdownTimer = null;
let unlockFailedAttempts = 0;

function collectPairingPayloadAndBaseUrl() {
  const owner = els.ghOwner.value.trim() || state.config.owner;
  const repo = els.ghRepo.value.trim() || state.config.repo;
  const branch = els.ghBranch.value.trim() || state.config.branch || "main";
  const token = els.ghToken.value.trim() || state.config.token;
  if (!owner || !repo || !token) {
    throw new Error("請先填寫並連線 GitHub Owner、Repo 與 Token。");
  }

  const pairUser = els.pairUserSelect.value || state.currentUser;
  const payload = { o: owner, r: repo, b: branch, t: token, u: pairUser };

  const geminiKey = els.geminiApiKey.value.trim() || state.aiConfig.apiKey;
  const geminiModel = els.geminiModel.value || state.aiConfig.model || DEFAULT_GEMINI_MODEL;
  if (els.pairIncludeGemini.checked && geminiKey) {
    payload.g = geminiKey;
    payload.m = geminiModel;
  }

  const baseUrl =
    location.protocol === "http:" || location.protocol === "https:"
      ? `${location.origin}${location.pathname}`
      : `https://${owner}.github.io/diary-web/`;

  return { payload, baseUrl, pairUser };
}

function buildPairingUrl() {
  const { payload, baseUrl } = collectPairingPayloadAndBaseUrl();
  const encoded = toBase64Url(JSON.stringify(payload));
  return `${baseUrl}#pair=${encoded}`;
}

function hideQrPreview() {
  lastGeneratedPairUrl = "";
  lastGeneratedEncUrl = "";
  lastGeneratedEncPin = "";
  clearInterval(encCountdownTimer);
  encCountdownTimer = null;
  els.qrCanvasBox.innerHTML = "";
  els.qrPreviewArea.classList.add("hidden");
  els.encLinkArea.classList.add("hidden");
  els.hideQrBtn.classList.add("hidden");
}

function applyDecodedPairingData(data) {
  if (!data || !data.o || !data.r || !data.t) {
    throw new Error("配對資料不完整");
  }

  state.config = {
    mode: "github",
    owner: String(data.o),
    repo: String(data.r),
    branch: String(data.b || "main"),
    token: String(data.t),
  };
  saveLocalConfig();

  if (data.u && USERS.some((u) => u.id === data.u)) {
    state.deviceOwner = data.u;
    state.currentUser = data.u;
    localStorage.setItem(STORAGE_KEYS.deviceOwner, state.deviceOwner);
    localStorage.setItem(STORAGE_KEYS.user, state.currentUser);
    updateDeviceOwnerUI();
    updateUserUI();
  }

  if (data.g) {
    const pairedModel =
      data.m && !DEPRECATED_GEMINI_MODELS.has(String(data.m))
        ? String(data.m)
        : DEFAULT_GEMINI_MODEL;
    state.aiConfig = {
      apiKey: String(data.g),
      model: pairedModel,
    };
    saveAiConfig();
  }

  state.aiDiaryCache = null;
}

function closeUnlockPairModal() {
  clearInterval(unlockCountdownTimer);
  unlockCountdownTimer = null;
  pendingEncryptedEnvelope = null;
  els.unlockPairModal.classList.add("hidden");
}

function openUnlockPairModal(envelope) {
  pendingEncryptedEnvelope = envelope;
  unlockFailedAttempts = 0;
  els.unlockPinInput.value = "";
  els.unlockPinInput.disabled = false;
  els.unlockSubmitBtn.disabled = false;
  els.unlockStatusMsg.textContent = "";
  els.unlockStatusMsg.className = "status-msg";

  const isLineBrowser = /\bLine\//i.test(navigator.userAgent || "");
  els.unlockLineHint.classList.toggle("hidden", !isLineBrowser);

  const updateTimer = () => {
    const { remainSec, text } = formatRemainingMmSs(envelope.exp);
    if (remainSec <= 0) {
      els.unlockCountdown.textContent = "連結已超過 5 分鐘效期";
      els.unlockCountdown.classList.add("expired");
      els.unlockPinInput.disabled = true;
      els.unlockSubmitBtn.disabled = true;
      els.unlockStatusMsg.className = "status-msg error";
      els.unlockStatusMsg.textContent = "此限時配對連結已過期，請對方重新產生一組新連結。";
      clearInterval(unlockCountdownTimer);
      unlockCountdownTimer = null;
    } else {
      els.unlockCountdown.textContent = `連結有效剩餘：${text}`;
      els.unlockCountdown.classList.remove("expired");
    }
  };

  updateTimer();
  clearInterval(unlockCountdownTimer);
  unlockCountdownTimer = setInterval(updateTimer, 1000);

  els.unlockPairModal.classList.remove("hidden");
  setTimeout(() => els.unlockPinInput.focus(), 80);
}

function clearPairingParamsFromUrl() {
  try {
    history.replaceState(null, "", `${location.pathname}`);
  } catch (_) {
    location.hash = "";
  }
}

function tryApplyPairingFromUrl() {
  const params = new URLSearchParams(location.search || "");
  const queryEpair = params.get("epair");
  const hash = location.hash || "";

  let isEncrypted = false;
  let encoded = "";

  if (queryEpair) {
    isEncrypted = true;
    encoded = queryEpair.trim();
  } else if (hash.startsWith("#epair=")) {
    isEncrypted = true;
    encoded = decodeURIComponent(hash.slice("#epair=".length)).trim();
  } else if (hash.startsWith("#pair=")) {
    isEncrypted = false;
    encoded = decodeURIComponent(hash.slice("#pair=".length)).trim();
  } else {
    return false;
  }

  if (isEncrypted) {
    try {
      const envelope = JSON.parse(fromBase64Url(encoded));
      if (!envelope || !envelope.s || !envelope.iv || !envelope.c || !envelope.exp) {
        throw new Error("加密連結格式不正確");
      }
      // 尚未解鎖前不先清掉網址，避免對方從 LINE 內建瀏覽器切換到 Safari/Chrome 時遺失配對碼
      openUnlockPairModal(envelope);
      return true;
    } catch (err) {
      clearPairingParamsFromUrl();
      showToast(`加密配對連結無效：${err.message}`, 4500);
      return false;
    }
  }

  // 明文現場 QR Code：立刻清除網址列片段
  clearPairingParamsFromUrl();
  try {
    const data = JSON.parse(fromBase64Url(encoded));
    applyDecodedPairingData(data);
    showToast(`✅ 手機配對成功！已切換為 ${state.currentUser} 並自動同步日記`, 4500);
    return true;
  } catch (err) {
    showToast(`配對連結無效：${err.message}`, 4500);
    return false;
  }
}

function openSettingsModal() {
  updateDeviceOwnerUI();
  els.modeRadios.forEach((r) => {
    r.checked = r.value === state.config.mode;
  });
  els.ghOwner.value = state.config.owner || "";
  els.ghRepo.value = state.config.repo || "";
  els.ghBranch.value = state.config.branch || "main";
  els.ghToken.value = state.config.token || "";
  els.ghToken.type = "password";
  els.pairUserSelect.value = state.currentUser;
  hideQrPreview();
  els.githubConfigFields.classList.toggle("hidden", state.config.mode !== "github");
  updateMigrateButtonVisibility();
  els.githubStatusMsg.textContent = "";
  els.githubStatusMsg.className = "status-msg";

  els.geminiApiKey.value = state.aiConfig.apiKey || "";
  els.geminiApiKey.type = "password";
  ensureModelOptionExists(state.aiConfig.model || DEFAULT_GEMINI_MODEL);
  els.aiConfigStatusMsg.textContent = "";
  els.aiConfigStatusMsg.className = "status-msg";

  els.settingsModal.classList.remove("hidden");
}

function closeSettingsModal() {
  hideQrPreview();
  els.settingsModal.classList.add("hidden");
}

function closeMobileSidebar() {
  els.sidebar.classList.remove("open");
  els.sidebarBackdrop.classList.add("hidden");
}

// ---------- 事件綁定 ----------
function bindEvents() {
  const toggleTheme = () => applyTheme(state.theme === "dark" ? "light" : "dark");
  els.themeToggle.addEventListener("click", toggleTheme);
  els.mobileThemeToggle.addEventListener("click", toggleTheme);
  els.ambianceToggle.addEventListener("click", () => applyAmbiance(!state.ambiance));

  // 新批註提醒與那年今日互動
  els.jumpNewNoteBtn.addEventListener("click", () => {
    const targetDate = els.newNotesBanner.dataset.targetDate;
    if (targetDate) {
      selectDate(targetDate);
    }
  });
  els.dismissNewNotesBtn.addEventListener("click", () => {
    const unreadIds = getUnreadPartnerNotes().map((x) => x.note.id);
    markNotesSeen(state.deviceOwner, unreadIds);
    renderNewNotesBanner();
  });
  els.otdJumpBtn.addEventListener("click", () => {
    if (state.otdSelectedDate) {
      selectDate(state.otdSelectedDate);
    }
  });
  els.otdDismissBtn.addEventListener("click", () => {
    state.otdDismissedDate = state.selectedDate;
    renderOnThisDay();
  });
  els.openMonthSummaryBtn.addEventListener("click", () => {
    const ym = `${state.calendarYear}-${String(state.calendarMonth + 1).padStart(2, "0")}`;
    state.summaryYm = ym;
    switchView("stats");
    closeMobileSidebar();
    els.mainContent.scrollTo({ top: 0, behavior: "smooth" });
  });

  els.syncNowBtn.addEventListener("click", async () => {
    if (state.dirty) await saveCurrentEntry();
    state.aiDiaryCache = null;
    await loadEntriesForCurrentUser();
  });

  els.userPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      switchUser(pill.dataset.user);
      closeMobileSidebar();
    });
  });

  els.mobileMenuBtn.addEventListener("click", () => {
    els.sidebar.classList.add("open");
    els.sidebarBackdrop.classList.remove("hidden");
  });
  els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  els.navTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchView(tab.dataset.view);
      closeMobileSidebar();
    });
  });

  els.prevMonthBtn.addEventListener("click", () => {
    if (state.calendarMonth === 0) {
      state.calendarMonth = 11;
      state.calendarYear--;
    } else {
      state.calendarMonth--;
    }
    renderCalendar();
  });

  els.nextMonthBtn.addEventListener("click", () => {
    if (state.calendarMonth === 11) {
      state.calendarMonth = 0;
      state.calendarYear++;
    } else {
      state.calendarMonth++;
    }
    renderCalendar();
  });

  els.calendarYearSelect.addEventListener("change", (e) => {
    state.calendarYear = Number(e.target.value);
    renderCalendar();
  });

  els.calendarMonthSelect.addEventListener("change", (e) => {
    state.calendarMonth = Number(e.target.value);
    renderCalendar();
  });

  els.todayBtn.addEventListener("click", () => {
    switchView("write");
    selectDate(todayKey());
    closeMobileSidebar();
  });

  els.prevDayBtn.addEventListener("click", () => {
    selectDate(shiftDays(state.selectedDate, -1));
  });

  els.nextDayBtn.addEventListener("click", () => {
    selectDate(shiftDays(state.selectedDate, 1));
  });

  // 滑鼠滾輪翻頁（寫日記區：往下滾翻下一天、往上滾翻前一天）
  let wheelLockUntil = 0;
  let lastInnerScrollAt = 0;
  let wheelAccum = 0;
  let wheelResetTimer = null;

  els.mainContent.addEventListener(
    "wheel",
    (e) => {
      if (state.view !== "write") return;
      if (!els.settingsModal.classList.contains("hidden")) return;
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;

      const now = performance.now();

      // 長篇日記、批註輸入框、便利貼輸入框或主區域有捲軸時，優先正常捲動；到頂／到底停頓一下再捲頁
      const activeTa =
        e.target && e.target.tagName === "TEXTAREA" ? e.target : null;
      if (activeTa && activeTa.scrollHeight > activeTa.clientHeight + 2) {
        const atTop = activeTa.scrollTop <= 1;
        const atBottom = activeTa.scrollTop + activeTa.clientHeight >= activeTa.scrollHeight - 2;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
          lastInnerScrollAt = now;
          wheelAccum = 0;
          return;
        }
        if (now - lastInnerScrollAt < 350) {
          return;
        }
      }

      const mc = els.mainContent;
      if (mc.scrollHeight > mc.clientHeight + 4) {
        const mcAtTop = mc.scrollTop <= 1;
        const mcAtBottom = mc.scrollTop + mc.clientHeight >= mc.scrollHeight - 2;
        if ((e.deltaY < 0 && !mcAtTop) || (e.deltaY > 0 && !mcAtBottom)) {
          lastInnerScrollAt = now;
          wheelAccum = 0;
          return;
        }
        if (now - lastInnerScrollAt < 350) {
          return;
        }
      }

      e.preventDefault();

      if (now < wheelLockUntil) {
        wheelAccum = 0;
        return;
      }

      wheelAccum += e.deltaY;
      clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => {
        wheelAccum = 0;
      }, 180);

      if (Math.abs(wheelAccum) < 35) return;

      const deltaDay = wheelAccum > 0 ? 1 : -1;
      wheelAccum = 0;
      wheelLockUntil = now + 540;
      selectDate(shiftDays(state.selectedDate, deltaDay));
    },
    { passive: false }
  );

  els.entryContent.addEventListener("input", scheduleAutoSave);

  // 下方彩色批註區互動
  els.openNoteComposerBtn.addEventListener("click", () => {
    if (els.noteComposer.classList.contains("hidden")) {
      openNoteComposer(null);
    } else {
      closeNoteComposer();
    }
  });
  els.cancelNoteBtn.addEventListener("click", closeNoteComposer);
  els.toggleNotesCollapseBtn.addEventListener("click", () => {
    state.notesExpanded = !state.notesExpanded;
    renderNotes();
  });
  els.noteAuthorBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.noteComposerAuthor = btn.dataset.author;
      state.noteComposerColor =
        DEFAULT_NOTE_COLOR_BY_AUTHOR[state.noteComposerAuthor] || "blue";
      updateNoteComposerControlsUI();
    });
  });
  els.inkSwatches.forEach((sw) => {
    sw.addEventListener("click", () => {
      state.noteComposerColor = sw.dataset.color;
      updateNoteComposerControlsUI();
    });
  });
  els.noteComposer.addEventListener("submit", upsertNoteFromComposer);
  els.noteComposerInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      upsertNoteFromComposer();
    }
  });

  // 右側當頁便利貼互動
  els.openStickyComposerBtn.addEventListener("click", () => {
    if (els.stickyComposer.classList.contains("hidden")) {
      openStickyComposer(null);
    } else {
      closeStickyComposer();
    }
  });
  els.cancelStickyBtn.addEventListener("click", closeStickyComposer);
  els.stickySwatches.forEach((sw) => {
    sw.addEventListener("click", () => {
      state.stickyComposerColor = sw.dataset.color;
      updateStickyComposerUI();
    });
  });
  els.stickyComposer.addEventListener("submit", upsertStickyFromComposer);
  els.stickyComposerInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      upsertStickyFromComposer();
    }
  });

  els.saveEntryBtn.addEventListener("click", saveCurrentEntry);
  els.deleteEntryBtn.addEventListener("click", deleteCurrentEntry);

  window.addEventListener("beforeunload", (e) => {
    if (state.dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (state.view === "write") saveCurrentEntry();
    }
    if (e.altKey && state.view === "write" && els.settingsModal.classList.contains("hidden")) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        selectDate(shiftDays(state.selectedDate, -1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        selectDate(shiftDays(state.selectedDate, 1));
      }
    }
    if (e.key === "Escape") {
      closeSettingsModal();
    }
  });

  els.statsYearSelect.addEventListener("change", (e) => {
    state.statsYear = Number(e.target.value);
    renderHeatmap(state.statsYear);
  });
  els.summaryMonthSelect.addEventListener("change", (e) => {
    state.summaryYm = e.target.value;
    renderMonthlySummary();
  });
  els.generateSummaryBtn.addEventListener("click", generateMonthlySummary);
  els.monthlySummaryBody.addEventListener("click", (e) => {
    const btn = e.target.closest(".ai-date-link");
    if (btn && btn.dataset.jumpDate) {
      switchView("write");
      selectDate(btn.dataset.jumpDate);
    }
  });
  els.searchInput.addEventListener("input", renderSearchResults);
  els.searchFilterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      state.searchFilter = chip.dataset.filter || "all";
      els.searchFilterChips.forEach((c) =>
        c.classList.toggle("active", c.dataset.filter === state.searchFilter)
      );
      renderSearchResults();
    });
  });
  els.exportYearBtn.addEventListener("click", exportYearMarkdown);

  // 設定彈窗
  els.settingsBtn.addEventListener("click", openSettingsModal);
  els.closeSettingsBtn.addEventListener("click", closeSettingsModal);
  els.ownerPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const nextOwner = pill.dataset.owner;
      if (!USERS.some((u) => u.id === nextOwner)) return;
      state.deviceOwner = nextOwner;
      localStorage.setItem(STORAGE_KEYS.deviceOwner, state.deviceOwner);
      updateDeviceOwnerUI();
      renderNewNotesBanner();
      showToast(`已設定此裝置主人為 ${state.deviceOwner}`);
    });
  });
  els.settingsModal.addEventListener("click", (e) => {
    if (e.target === els.settingsModal) closeSettingsModal();
  });

  els.modeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      const mode = radio.value;
      els.githubConfigFields.classList.toggle("hidden", mode !== "github");
      if (mode === "local") {
        state.config.mode = "local";
        saveLocalConfig();
        loadLocalEntries();
        loadLocalSummaries();
        updateStorageBadge();
        renderCalendar();
        renderEditor();
        if (state.view === "stats") renderStats();
      }
    });
  });

  els.connectGithubBtn.addEventListener("click", async () => {
    const owner = els.ghOwner.value.trim();
    const repo = els.ghRepo.value.trim();
    const branch = els.ghBranch.value.trim() || "main";
    const token = els.ghToken.value.trim();

    if (!owner || !repo || !token) {
      els.githubStatusMsg.className = "status-msg error";
      els.githubStatusMsg.textContent = "請完整填寫 Owner、Repo 與 Token。";
      return;
    }

    els.githubStatusMsg.className = "status-msg";
    els.githubStatusMsg.textContent = "連線並讀取日記中...";

    try {
      const nextConfig = { mode: "github", owner, repo, branch, token };
      const remote = await fetchUserDataFromGitHub(nextConfig, state.currentUser);
      state.config = nextConfig;
      state.entries = remote.entries;
      state.summaries = remote.summaries;
      state.aiDiaryCache = null;
      saveLocalConfig();
      updateStorageBadge();
      updateMigrateButtonVisibility();
      renderCalendar();
      renderEditor();
      renderNewNotesBanner();
      if (state.view === "stats") renderStats();
      els.githubStatusMsg.className = "status-msg ok";
      els.githubStatusMsg.textContent = `連線成功！共讀取 ${state.currentUser} 的 ${Object.keys(remote.entries).length} 篇日記。`;
    } catch (err) {
      els.githubStatusMsg.className = "status-msg error";
      els.githubStatusMsg.textContent = `連線失敗：${err.message}`;
    }
  });

  els.migrateLegacyBtn.addEventListener("click", async () => {
    const legacyList = getLegacyRootEntries();
    if (legacyList.length === 0) return;
    els.githubStatusMsg.className = "status-msg";
    els.githubStatusMsg.textContent = `正在整理 ${legacyList.length} 篇舊日記到 ${LEGACY_ROOT_OWNER}/ ...`;
    try {
      for (const item of legacyList) {
        const moved = await saveEntryToGitHub(state.config, LEGACY_ROOT_OWNER, item);
        state.entries[item.date] = { ...item, ...moved };
      }
      updateMigrateButtonVisibility();
      els.githubStatusMsg.className = "status-msg ok";
      els.githubStatusMsg.textContent = `整理完成！已將 ${legacyList.length} 篇日記移入 ${LEGACY_ROOT_OWNER}/ 資料夾。`;
    } catch (err) {
      els.githubStatusMsg.className = "status-msg error";
      els.githubStatusMsg.textContent = `整理失敗：${err.message}`;
    }
  });

  els.logoutGithubBtn.addEventListener("click", () => {
    state.config = { mode: "local", owner: "", repo: "", branch: "main", token: "" };
    state.aiDiaryCache = null;
    saveLocalConfig();
    els.ghToken.value = "";
    loadLocalEntries();
    loadLocalSummaries();
    updateStorageBadge();
    renderCalendar();
    renderEditor();
    openSettingsModal();
    els.githubStatusMsg.className = "status-msg ok";
    els.githubStatusMsg.textContent = "已清除本機金鑰並切回本機試玩模式。";
  });

  // 金鑰顯示／複製與手機 QR Code 配對
  els.toggleGhTokenBtn.addEventListener("click", () => {
    els.ghToken.type = els.ghToken.type === "password" ? "text" : "password";
  });
  els.copyGhTokenBtn.addEventListener("click", () => {
    copyTextToClipboard(els.ghToken.value.trim(), "已複製 GitHub Token");
  });
  els.toggleGeminiKeyBtn.addEventListener("click", () => {
    els.geminiApiKey.type = els.geminiApiKey.type === "password" ? "text" : "password";
  });
  els.copyGeminiKeyBtn.addEventListener("click", () => {
    copyTextToClipboard(els.geminiApiKey.value.trim(), "已複製 Gemini API Key");
  });

  els.generateEncLinkBtn.addEventListener("click", async () => {
    try {
      hideQrPreview();
      const { payload, baseUrl, pairUser } = collectPairingPayloadAndBaseUrl();
      const pin = generateSixDigitPin();
      const expiresAt = Date.now() + PAIR_LINK_TTL_MS;

      els.githubStatusMsg.className = "status-msg";
      els.githubStatusMsg.textContent = "正在以 AES-256 加密產生限時連結...";

      const envelope = await encryptPairingPayload(payload, pin, expiresAt);
      // 加上 openExternalBrowser=1 讓 LINE 直接用外部 Safari/Chrome 開啟，且使用 query 參數避免被 LINE 吃掉 #hash
      const encUrl = `${baseUrl}?openExternalBrowser=1&epair=${toBase64Url(JSON.stringify(envelope))}`;
      lastGeneratedEncUrl = encUrl;
      lastGeneratedEncPin = pin;

      els.encPinCode.textContent = `${pin.slice(0, 3)} ${pin.slice(3)}`;
      els.encLinkArea.classList.remove("hidden");
      els.hideQrBtn.classList.remove("hidden");

      const updateSenderTimer = () => {
        const { remainSec, text } = formatRemainingMmSs(expiresAt);
        if (remainSec <= 0) {
          els.encCountdown.textContent = "已過期";
          els.encCountdown.classList.add("expired");
          clearInterval(encCountdownTimer);
          encCountdownTimer = null;
        } else {
          els.encCountdown.textContent = `剩餘 ${text}`;
          els.encCountdown.classList.remove("expired");
        }
      };
      updateSenderTimer();
      encCountdownTimer = setInterval(updateSenderTimer, 1000);

      els.githubStatusMsg.className = "status-msg ok";
      els.githubStatusMsg.textContent = `已產生「${pairUser}」的 5 分鐘加密連結！請複製連結傳 LINE，並另外告知 6 位數密碼。`;
    } catch (err) {
      els.githubStatusMsg.className = "status-msg error";
      els.githubStatusMsg.textContent = err.message;
    }
  });

  els.copyEncLinkBtn.addEventListener("click", () => {
    copyTextToClipboard(lastGeneratedEncUrl, "已複製 5 分鐘加密連結（不含密碼）");
  });

  els.copyEncPinBtn.addEventListener("click", () => {
    copyTextToClipboard(lastGeneratedEncPin, "已複製 6 位數密碼");
  });

  els.generateQrBtn.addEventListener("click", () => {
    try {
      hideQrPreview();
      if (typeof window.qrcode !== "function") {
        throw new Error("QR Code 模組尚未載入完成，請重新整理頁面後再試。");
      }
      const pairUrl = buildPairingUrl();
      lastGeneratedPairUrl = pairUrl;
      const qr = window.qrcode(0, "L");
      qr.addData(pairUrl, "Byte");
      qr.make();
      els.qrCanvasBox.innerHTML = qr.createSvgTag({ cellSize: 4, scalable: true });
      els.qrPreviewArea.classList.remove("hidden");
      els.hideQrBtn.classList.remove("hidden");
      els.githubStatusMsg.className = "status-msg ok";
      els.githubStatusMsg.textContent = `已產生「${els.pairUserSelect.value}」的現場掃描 QR Code。`;
    } catch (err) {
      els.githubStatusMsg.className = "status-msg error";
      els.githubStatusMsg.textContent = err.message;
    }
  });

  els.copyPairLinkBtn.addEventListener("click", () => {
    copyTextToClipboard(lastGeneratedPairUrl, "已複製手機配對連結");
  });

  els.hideQrBtn.addEventListener("click", hideQrPreview);

  // 接收端：輸入 6 位數密碼解鎖加密配對連結
  els.closeUnlockBtn.addEventListener("click", closeUnlockPairModal);
  els.unlockPairForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!pendingEncryptedEnvelope) return;
    if (Date.now() > pendingEncryptedEnvelope.exp) {
      els.unlockStatusMsg.className = "status-msg error";
      els.unlockStatusMsg.textContent = "連結已過期，請對方重新產生。";
      return;
    }

    const pin = els.unlockPinInput.value.replace(/\D/g, "");
    if (pin.length !== 6) {
      els.unlockStatusMsg.className = "status-msg error";
      els.unlockStatusMsg.textContent = "請輸入完整的 6 位數字密碼。";
      return;
    }

    els.unlockSubmitBtn.disabled = true;
    els.unlockStatusMsg.className = "status-msg";
    els.unlockStatusMsg.textContent = "正在解密並連線同步...";

    try {
      const data = await decryptPairingEnvelope(pendingEncryptedEnvelope, pin);
      applyDecodedPairingData(data);
      clearPairingParamsFromUrl();
      closeUnlockPairModal();
      await loadEntriesForCurrentUser();
      showToast(`✅ 配對成功！歡迎 ${state.currentUser}，已自動同步日記`, 4500);
    } catch (err) {
      els.unlockSubmitBtn.disabled = false;
      if (err && err.message === "EXPIRED") {
        els.unlockStatusMsg.className = "status-msg error";
        els.unlockStatusMsg.textContent = "連結已超過 5 分鐘效期，請重新產生。";
        return;
      }
      unlockFailedAttempts++;
      if (unlockFailedAttempts >= 5) {
        els.unlockPinInput.disabled = true;
        els.unlockSubmitBtn.disabled = true;
        els.unlockStatusMsg.className = "status-msg error";
        els.unlockStatusMsg.textContent = "密碼錯誤次數過多，已鎖定此連結，請重新產生。";
      } else {
        els.unlockStatusMsg.className = "status-msg error";
        els.unlockStatusMsg.textContent = `密碼錯誤，請再試一次（剩餘 ${5 - unlockFailedAttempts} 次機會）。`;
        els.unlockPinInput.select();
      }
    }
  });

  // Gemini AI 設定與互動
  els.refreshModelsBtn.addEventListener("click", async () => {
    const apiKey = els.geminiApiKey.value.trim() || state.aiConfig.apiKey;
    if (!apiKey) {
      els.aiConfigStatusMsg.className = "status-msg error";
      els.aiConfigStatusMsg.textContent = "請先填入 Gemini API Key 才能讀取可用模型列表。";
      return;
    }
    els.aiConfigStatusMsg.className = "status-msg";
    els.aiConfigStatusMsg.textContent = "讀取可用模型列表中...";
    try {
      const models = await fetchAvailableGeminiModels(apiKey);
      populateGeminiModelSelect(models, els.geminiModel.value);
      els.aiConfigStatusMsg.className = "status-msg ok";
      els.aiConfigStatusMsg.textContent = `已更新可用模型（共 ${models.length} 個），請按「儲存 AI 設定」套用。`;
    } catch (err) {
      els.aiConfigStatusMsg.className = "status-msg error";
      els.aiConfigStatusMsg.textContent = `讀取模型失敗：${err.message}`;
    }
  });

  els.saveAiConfigBtn.addEventListener("click", () => {
    const apiKey = els.geminiApiKey.value.trim();
    const model = els.geminiModel.value || DEFAULT_GEMINI_MODEL;
    state.aiConfig = { apiKey, model };
    saveAiConfig();
    els.aiConfigStatusMsg.className = "status-msg ok";
    els.aiConfigStatusMsg.textContent = apiKey
      ? `已儲存 Gemini 設定（${model}）。`
      : "已更新模型設定（尚未填入 API Key）。";
    if (state.view === "ai") renderAiMessages();
  });

  els.clearAiConfigBtn.addEventListener("click", () => {
    state.aiConfig.apiKey = "";
    els.geminiApiKey.value = "";
    saveAiConfig();
    els.aiConfigStatusMsg.className = "status-msg ok";
    els.aiConfigStatusMsg.textContent = "已清除本機儲存的 Gemini API Key。";
    if (state.view === "ai") renderAiMessages();
  });

  els.aiOpenSettingsBtn.addEventListener("click", openSettingsModal);
  els.aiForm.addEventListener("submit", handleAiSubmit);
  els.aiInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAiSubmit();
    }
  });
  els.aiClearBtn.addEventListener("click", () => {
    state.aiMessages = [];
    renderAiMessages();
  });
  els.aiRefreshBtn.addEventListener("click", async () => {
    showToast("正在重新讀取所有使用者的最新日記...");
    try {
      const all = await fetchAllUsersEntriesForAI(true);
      renderAiRangeChips();
      const parts = USERS.map((u) => `${u.label} ${Object.keys(all[u.id] || {}).length} 篇`);
      showToast(`已更新日記庫：${parts.join(" · ")}`);
    } catch (err) {
      showToast(`讀取失敗：${err.message}`, 4500);
    }
  });
  els.aiRangeFrom.addEventListener("change", (e) => {
    state.aiRangeFrom = e.target.value;
  });
  els.aiRangeTo.addEventListener("change", (e) => {
    state.aiRangeTo = e.target.value;
  });
  els.aiMessages.addEventListener("click", (e) => {
    const btn = e.target.closest(".ai-date-link");
    if (btn && btn.dataset.jumpDate) {
      jumpToDateFromAi(btn.dataset.jumpDate);
    }
  });

  els.seedSampleBtn.addEventListener("click", () => {
    if (state.config.mode !== "local") {
      alert("請先切換回「本機試玩模式」再載入範例日記。");
      return;
    }
    state.entries = { ...state.entries, ...createSampleEntries() };
    saveLocalEntries();
    renderCalendar();
    renderEditor();
    if (state.view === "stats") renderStats();
    closeSettingsModal();
  });

  els.clearLocalBtn.addEventListener("click", () => {
    if (!confirm("確定要清空所有本機試玩日記嗎？")) return;
    state.entries = {};
    localStorage.setItem(STORAGE_KEYS.seeded, "1");
    saveLocalEntries();
    renderCalendar();
    renderEditor();
    if (state.view === "stats") renderStats();
    closeSettingsModal();
  });
}

// ---------- 初始化 ----------
async function init() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || "dark";
  applyTheme(savedTheme);

  const savedAmbiance = localStorage.getItem(STORAGE_KEYS.ambiance);
  applyAmbiance(savedAmbiance !== "off");
  applySeasonForDate(state.selectedDate);

  const savedUser = localStorage.getItem(STORAGE_KEYS.user);
  if (USERS.some((u) => u.id === savedUser)) {
    state.currentUser = savedUser;
  }
  const savedOwner = localStorage.getItem(STORAGE_KEYS.deviceOwner);
  if (USERS.some((u) => u.id === savedOwner)) {
    state.deviceOwner = savedOwner;
  } else {
    state.deviceOwner = state.currentUser;
    localStorage.setItem(STORAGE_KEYS.deviceOwner, state.deviceOwner);
  }
  updateDeviceOwnerUI();
  updateUserUI();

  loadLocalConfig();
  loadAiConfig();
  bindEvents();
  tryApplyPairingFromUrl();
  await loadEntriesForCurrentUser();
}

init();
