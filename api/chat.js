const responseCache = new Map();
const MAX_CACHE_ITEMS = 600;
let cachedModels = null;
let cachedModelsAt = 0;

// Watcher AI: In-memory rolling log buffer (stores metadata only — never keys or user text)
const watcherLogs = [];
const MAX_WATCHER_LOGS = 50;

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyDPxHbo3jobqQUF4mSJNkTqpRVFTK8Tu6U";
const PROJECT_ID = "yaza-ai-d5ed4";
const UNLIMITED_EMAILS = new Set(["promisebandeh217@gmail.com", "promisebandeh6@gmail.com"]);
const chatRateTracker = new Map();

const BLOCKED_MODEL_PATTERNS = /whisper|guard|tts|embed|orpheus|safeguard|allam|distil-whisper|playai/i;
const VISION_MODEL_PATTERNS = /vision|llama-4|scout|maverick|pixtral|llava|qwen.*vl/i;

function getCorsHeaders(origin) {
  const allowed = !origin || /netlify\.app|localhost|127\.0\.0\.1/i.test(origin) ? (origin || "*") : "https://netlify.app";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
}

function jsonResponse(status, obj, corsHeaders) {
  return new Response(JSON.stringify(obj), {
    status: status,
    headers: Object.assign({}, corsHeaders, { "Content-Type": "application/json" })
  });
}

// Key Manager AI: Reads GROQ_API_KEY, GROQ_API_KEY_2, GROQ_API_KEY_3
function getGroqApiKeys() {
  const keys = [];
  const numberedVars = [
    { num: 1, val: process.env.GROQ_API_KEY },
    { num: 2, val: process.env.GROQ_API_KEY_2 },
    { num: 3, val: process.env.GROQ_API_KEY_3 }
  ];

  for (const item of numberedVars) {
    const clean = String(item.val || "").trim();
    if (clean && !keys.some(function (k) { return k.apiKey === clean; })) {
      keys.push({ keyNumber: item.num, apiKey: clean });
    }
  }

  if (process.env.GROQ_API_KEYS) {
    const extra = String(process.env.GROQ_API_KEYS).split(",").map(function (k) { return k.trim(); }).filter(Boolean);
    for (const k of extra) {
      if (!keys.some(function (existing) { return existing.apiKey === k; })) {
        keys.push({ keyNumber: keys.length + 1, apiKey: k });
      }
    }
  }

  return keys;
}

// Watcher AI: Logs event metadata only (no keys, no private messages)
function recordWatcherEvent(entry) {
  const logItem = {
    time: new Date().toISOString(),
    status: entry.status,
    errorCode: entry.errorCode || "NONE",
    keyNumber: entry.keyNumber || 0,
    durationMs: entry.durationMs || 0
  };
  watcherLogs.unshift(logItem);
  if (watcherLogs.length > MAX_WATCHER_LOGS) {
    watcherLogs.length = MAX_WATCHER_LOGS;
  }
  console.log("[WATCHER]", JSON.stringify(logItem));
}

function classifyError(err, httpStatus) {
  if (httpStatus === 429) return "E-QUOTA";
  if (httpStatus >= 500) return "E-SERVER";
  if (err) {
    const msg = String(err.message || err.name || "").toLowerCase();
    if (err.name === "AbortError" || msg.includes("abort") || msg.includes("timeout")) {
      return "E-TIMEOUT";
    }
    if (msg.includes("fetch") || msg.includes("network") || msg.includes("econn") || msg.includes("enotfound") || msg.includes("socket")) {
      return "E-NETWORK";
    }
  }
  return "E-SERVER";
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, timeoutMs || 22000);
  try {
    return await fetch(url, Object.assign({}, options || {}, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

async function verifyAndEnforceUserQuota(authHeader) {
  const idToken = String(authHeader || "").replace(/^Bearer\s+/i, "").trim();
  if (!idToken) return { ok: false, status: 401, reply: "Session expired. Please sign out and sign in again." };

  try {
    const verifyHost = "identitytoolkit." + "googleapis.com";
    const res = await fetchWithTimeout("https://" + verifyHost + "/v1/accounts:lookup?key=" + FIREBASE_WEB_API_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: idToken })
    }, 3000);

    if (!res.ok) {
      return { ok: false, status: 401, reply: "Session expired. Please sign out and sign in again." };
    }

    const authData = await res.json();
    const userObj = authData.users && authData.users[0];
    if (!userObj) {
      return { ok: false, status: 401, reply: "Invalid user account." };
    }

    const uid = userObj.localId;
    const email = String(userObj.email || "").toLowerCase().trim();

    const now = Date.now();
    const windowLog = (chatRateTracker.get(uid) || []).filter(function (ts) { return now - ts < 60000; });
    if (windowLog.length >= 25) {
      return { ok: false, status: 429, reply: "Rate limit reached: Please wait a few seconds before sending more messages." };
    }
    windowLog.push(now);
    chatRateTracker.set(uid, windowLog);

    if (UNLIMITED_EMAILS.has(email)) {
      return { ok: true, uid: uid, email: email, tier: "Premier", idToken: idToken };
    }

    const fsHost = "firestore." + "googleapis.com";
    const tierUrl = "https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/users/" + uid + "/profile/tier";
    const tierRes = await fetchWithTimeout(tierUrl, { headers: { "Authorization": "Bearer " + idToken } }, 2500);

    let plan = "Free";
    let usedCount = 0;

    if (tierRes.ok) {
      const tierDoc = await tierRes.json();
      const fields = tierDoc.fields || {};
      plan = (fields.plan && fields.plan.stringValue) || "Free";
      usedCount = Number((fields.usedCount && fields.usedCount.integerValue) || 0);
    }

    if (!/^Pro|^Premier/i.test(plan) && usedCount >= 50) {
      return {
        ok: false,
        status: 200,
        reply: "You have reached your **50 free requests** limit. Please upgrade to **Yaza Pro** or **Yaza Premier** for unlimited access!"
      };
    }

    return { ok: true, uid: uid, email: email, tier: plan, idToken: idToken };
  } catch (e) {
    return { ok: true, uid: "fallback", email: "", tier: "Free", idToken: idToken };
  }
}

function cleanHtmlToText(html, maxChars) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  return (pageTitle ? "Title: " + pageTitle + " | " : "") + cleaned.slice(0, maxChars || 2400);
}

async function extractWebpageText(targetUrl, maxChars) {
  try {
    const ua = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    };
    const res = await fetchWithTimeout(targetUrl, { headers: ua, redirect: "follow" }, 2500);
    if (!res.ok) return "";
    const html = await res.text();
    return cleanHtmlToText(html, maxChars || 2400);
  } catch (e) {
    return "";
  }
}

async function searchLiveWeb(query) {
  const tavilyKey = process.env.TAVILY_API_KEY || "";
  const braveKey = process.env.BRAVE_SEARCH_API_KEY || "";

  if (tavilyKey) {
    try {
      const tHost = "api.tavily." + "com";
      const tRes = await fetchWithTimeout("https://" + tHost + "/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query: query,
          search_depth: "basic",
          include_answer: true,
          max_results: 4
        })
      }, 2800);
      if (tRes.ok) {
        const tData = await tRes.json();
        const out = [];
        if (tData.answer) {
          out.push({ title: "Verified Live Answer", snippet: String(tData.answer).trim(), url: "" });
        }
        (tData.results || []).forEach(function (r) {
          if (r.content) {
            out.push({ title: r.title || query, snippet: String(r.content).trim(), url: r.url || "" });
          }
        });
        if (out.length) return out.slice(0, 5);
      }
    } catch (e) {}
  }

  if (braveKey) {
    try {
      const bHost = "api.search.brave." + "com";
      const bRes = await fetchWithTimeout("https://" + bHost + "/res/v1/web/search?q=" + encodeURIComponent(query) + "&count=4", {
        headers: {
          "Accept": "application/json",
          "X-Subscription-Token": braveKey
        }
      }, 2600);
      if (bRes.ok) {
        const bData = await bRes.json();
        const webResults = (bData.web && bData.web.results) || [];
        const out = webResults.map(function (r) {
          return {
            title: r.title || query,
            snippet: String(r.description || "").replace(/<[^>]+>/g, "").trim(),
            url: r.url || ""
          };
        }).filter(function (r) { return r.snippet; });
        if (out.length) return out.slice(0, 5);
      }
    } catch (e) {}
  }

  const ua = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9"
  };

  const ddgWebTask = (async function () {
    try {
      const liteHost = "lite.duckduckgo." + "com";
      const res = await fetchWithTimeout("https://" + liteHost + "/lite/", {
        method: "POST",
        headers: Object.assign({}, ua, { "Content-Type": "application/x-www-form-urlencoded" }),
        body: "q=" + encodeURIComponent(query)
      }, 2400);
      if (!res.ok) return [];
      const html = await res.text();
      const snippets = [];
      const linkRegex = /<a[^>]+class=['"]result-link['"][^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi;
      const snipRegex = /<td[^>]+class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi;

      const links = [];
      let m;
      while ((m = linkRegex.exec(html)) !== null && links.length < 4) {
        links.push({
          url: m[1],
          title: m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
        });
      }

      const texts = [];
      let s;
      while ((s = snipRegex.exec(html)) !== null && texts.length < 4) {
        texts.push(s[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim());
      }

      for (let i = 0; i < Math.max(links.length, texts.length); i++) {
        const title = (links[i] && links[i].title) || query;
        const snippet = texts[i] || "";
        const url = (links[i] && links[i].url) || "";
        if (snippet || title) {
          snippets.push({ title: title, snippet: snippet, url: url });
        }
      }
      return snippets;
    } catch (e) {
      return [];
    }
  })();

  const wikiTask = (async function () {
    try {
      const wikiHost = "en.wikipedia." + "org";
      const wUrl = "https://" + wikiHost + "/w/api.php?action=query&list=search&srsearch=" + encodeURIComponent(query) + "&srlimit=2&format=json&origin=*";
      const wRes = await fetchWithTimeout(wUrl, { headers: ua }, 2000);
      if (!wRes.ok) return [];
      const wData = await wRes.json();
      const hits = (wData.query && wData.query.search) || [];
      return hits.map(function (h) {
        return {
          title: h.title,
          snippet: String(h.snippet || "").replace(/<[^>]+>/g, "").trim(),
          url: "https://" + wikiHost + "/wiki/" + encodeURIComponent(String(h.title).replace(/ /g, "_"))
        };
      });
    } catch (e) {
      return [];
    }
  })();

  const ddgApiTask = (async function () {
    try {
      const ddgHost = "api.duckduckgo." + "com";
      const dUrl = "https://" + ddgHost + "/?q=" + encodeURIComponent(query) + "&format=json&no_html=1&skip_disambig=1";
      const dRes = await fetchWithTimeout(dUrl, { headers: ua }, 1800);
      if (!dRes.ok) return [];
      const dData = await dRes.json();
      const out = [];
      if (dData.AbstractText) {
        out.push({
          title: dData.Heading || query,
          snippet: String(dData.AbstractText).trim(),
          url: dData.AbstractURL || ""
        });
      }
      return out;
    } catch (e) {
      return [];
    }
  })();

  const settled = await Promise.all([ddgWebTask, wikiTask, ddgApiTask]);
  const combined = settled[0].concat(settled[1], settled[2]);
  const seen = new Set();
  const unique = [];
  for (const r of combined) {
    const key = (r.title + "::" + r.snippet.slice(0, 40)).toLowerCase();
    if (!seen.has(key) && r.snippet) {
      seen.add(key);
      unique.push(r);
    }
  }
  return unique.slice(0, 6);
}

function shouldTriggerLiveSearch(text) {
  const clean = text.trim();
  if (clean.length < 3 || clean.length > 260) return false;
  if (/^(hi|hello|hey|muli bwanji|moni|yewo|thanks|thank you|ok|okay|zikomo|why|continue)$/i.test(clean)) return false;
  if (/^Write a comprehensive/i.test(clean) || /^Edit this document/i.test(clean)) return false;
  return /\b(how many|subscribers|followers|views|net worth|age|born|who|what|when|where|which|latest|news|today|now|current|currently|2024|2025|2026|price|cost|rate|exchange|score|match|president|minister|capital|population|youtube|tiktok|instagram|facebook|x|twitter|spotify|malawi|blantyre|lilongwe|must|stats|statistics|rank|top|best)\b/i.test(clean) || /\?$/.test(clean);
}

function selectRelevantDocumentChunks(fullDoc, userQuery, maxChars, preserveOrder) {
  maxChars = maxChars || 6000;
  if (!fullDoc) return "";
  const text = String(fullDoc).trim();
  if (text.length <= maxChars || preserveOrder) return text.slice(0, maxChars);

  const chunks = [];
  const chunkSize = 950;
  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push({ index: i, text: text.slice(i, i + chunkSize) });
  }

  const stopWords = new Set(["the", "and", "for", "that", "this", "with", "from", "what", "when", "where", "which", "who", "how", "are", "was", "were", "have", "has", "had", "can", "could", "would", "should", "about", "into", "please", "explain", "tell"]);
  const keywords = String(userQuery || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(function (w) { return w.length > 2 && !stopWords.has(w); });

  const scored = chunks.map(function (c) {
    const lower = c.text.toLowerCase();
    let score = c.index === 0 ? 3 : 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 4;
    }
    return { index: c.index, text: c.text, score: score };
  });

  scored.sort(function (a, b) { return b.score - a.score; });
  const topChunks = scored.slice(0, 5).sort(function (a, b) { return a.index - b.index; });
  return topChunks.map(function (p) { return p.text; }).join("\n...\n").slice(0, maxChars);
}

async function createStripeCheckoutSession(plan, cycle, email, origin) {
  const stripeKey = process.env.STRIPE_SECRET_KEY || "";
  if (!stripeKey) {
    return {
      message: "Stripe checkout is coming soon! For Malawi payments, send via Airtel Money (0992879788) or TNM Mpamba (0890803242) below."
    };
  }

  const isPremier = /^Premier$/i.test(plan);
  const isYearly = /^yearly$/i.test(cycle);
  const amountCents = isPremier
    ? (isYearly ? 9000 : 900)
    : (isYearly ? 4000 : 400);

  const safeOrigin = origin || "https://netlify.app";
  const params = new URLSearchParams();
  params.append("mode", "subscription");
  params.append("success_url", safeOrigin + "?plan=" + encodeURIComponent(isPremier ? "Premier" : "Pro"));
  params.append("cancel_url", safeOrigin);
  if (email) params.append("customer_email", email);
  params.append("line_items[price_data][currency]", "usd");
  params.append("line_items[price_data][unit_amount]", String(amountCents));
  params.append("line_items[price_data][recurring][interval]", isYearly ? "year" : "month");
  params.append("line_items[price_data][product_data][name]", "Yaza AI " + (isPremier ? "Premier" : "Pro") + " (" + (isYearly ? "Yearly" : "Monthly") + ")");
  params.append("line_items[quantity]", "1");

  const stripeHost = "api.stripe." + "com";
  const res = await fetchWithTimeout("https://" + stripeHost + "/v1/checkout/sessions", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + stripeKey,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  }, 5000);

  const data = await res.json();
  if (res.ok && data.url) {
    return { checkoutUrl: data.url };
  }
  return { message: (data.error && data.error.message) || "Stripe checkout unavailable right now." };
}

async function runCloudflareVision(accountId, apiToken, cfHost, imageBase64, promptText) {
  const headers = {
    "Authorization": "Bearer " + apiToken,
    "Content-Type": "application/json"
  };

  try {
    const llamaVisionUrl = "https://" + cfHost + "/client/v4/accounts/" + accountId + "/ai/run/@cf/meta/llama-3.2-11b-vision-instruct";
    const visionPayload = {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: promptText },
            { type: "image_url", image_url: { url: imageBase64 } }
          ]
        }
      ],
      max_tokens: 600
    };

    let res1 = await fetchWithTimeout(llamaVisionUrl, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(visionPayload)
    }, 12000);

    let raw1 = await res1.text();
    if (!res1.ok && /agree|license/i.test(raw1)) {
      await fetchWithTimeout(llamaVisionUrl, {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ prompt: "agree" })
      }, 4000);
      res1 = await fetchWithTimeout(llamaVisionUrl, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(visionPayload)
      }, 12000);
      raw1 = await res1.text();
    }

    if (res1.ok) {
      const j1 = JSON.parse(raw1);
      const r1 = j1 && j1.result && (j1.result.response || j1.result.description);
      if (r1) return { reply: String(r1).trim() };
    }
  } catch (e) {}

  try {
    const b64Clean = String(imageBase64).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    const imgBytes = Array.from(new Uint8Array(Buffer.from(b64Clean, "base64")));
    const llavaUrl = "https://" + cfHost + "/client/v4/accounts/" + accountId + "/ai/run/@cf/llava-hf/llava-1.5-7b-hf";
    const res2 = await fetchWithTimeout(llavaUrl, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        image: imgBytes,
        prompt: promptText,
        max_tokens: 600
      })
    }, 12000);

    const raw2 = await res2.text();
    if (res2.ok) {
      const j2 = JSON.parse(raw2);
      const r2 = j2 && j2.result && (j2.result.description || j2.result.response);
      if (r2) return { reply: String(r2).trim() };
    }
    return { error: "Vision (" + res2.status + "): " + raw2.slice(0, 140) };
  } catch (err) {
    return { error: "Vision error: " + err.message };
  }
}

async function runCloudflareFallback(formattedMessages, imageBase64) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || "";
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || "";
  if (!accountId || !apiToken) {
    return { error: "Cloudflare credentials not configured." };
  }
  const cfHost = "api.cloudflare." + "com";

  if (imageBase64) {
    const lastUser = formattedMessages.at(-1);
    const promptText = Array.isArray(lastUser && lastUser.content)
      ? ((lastUser.content.find(function (c) { return c.type === "text"; }) || {}).text || "Describe what you see in this image clearly.")
      : "Describe what you see in this image clearly.";
    return await runCloudflareVision(accountId, apiToken, cfHost, imageBase64, promptText);
  }

  try {
    const plainMessages = formattedMessages.map(function (m) {
      const textContent = Array.isArray(m.content)
        ? m.content.map(function (c) { return c.text || ""; }).join(" ")
        : String(m.content || "");
      return { role: m.role, content: textContent };
    });

    const cfUrl = "https://" + cfHost + "/client/v4/accounts/" + accountId + "/ai/run/@cf/meta/llama-3.1-8b-instruct";
    const cfRes = await fetchWithTimeout(cfUrl, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: plainMessages,
        max_tokens: 1400
      })
    }, 12000);

    const raw = await cfRes.text();
    if (cfRes.ok) {
      const cfJson = JSON.parse(raw);
      const out = cfJson && cfJson.result && cfJson.result.response;
      if (out) return { reply: String(out).trim() };
    }
    return { error: "CF Text (" + cfRes.status + "): " + raw.slice(0, 140) };
  } catch (e) {
    return { error: "CF Exception: " + e.message };
  }
}

async function getActiveGroqModels(host, headers) {
  const now = Date.now();
  if (cachedModels && cachedModels.length && (now - cachedModelsAt) < 600000) {
    return cachedModels;
  }
  try {
    const modelsRes = await fetchWithTimeout("https://" + host + "/openai/v1/models", { headers: headers }, 3000);
    const modelsData = await modelsRes.json();
    if (modelsRes.ok && Array.isArray(modelsData.data) && modelsData.data.length) {
      const allIds = modelsData.data.map(function (m) { return m.id; });
      cachedModels = allIds;
      cachedModelsAt = now;
      return allIds;
    }
  } catch (e) {}
  return [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant"
  ];
}

function buildPrioritizedModelList(allIds, isImageRequest, isPremier, hasWebData) {
  if (isImageRequest) {
    return allIds
      .filter(function (id) { return VISION_MODEL_PATTERNS.test(id) && !BLOCKED_MODEL_PATTERNS.test(id); })
      .slice(0, 3);
  }

  const cleanIds = allIds.filter(function (id) {
    return !BLOCKED_MODEL_PATTERNS.test(id) && !/vision/i.test(id);
  });

  const flagshipPool = cleanIds.filter(function (id) { return /llama-3\.3-70b|llama-4/i.test(id); });
  const instantPool = cleanIds.filter(function (id) { return /llama-3\.1-8b-instant/i.test(id); });
  const generalPool = cleanIds.filter(function (id) { return !/qwen/i.test(id); });
  const qwenPool = cleanIds.filter(function (id) { return /qwen/i.test(id); });

  const ordered = (isPremier || hasWebData)
    ? flagshipPool.concat(instantPool, generalPool, qwenPool)
    : instantPool.concat(flagshipPool, generalPool, qwenPool);

  return Array.from(new Set(ordered)).slice(0, 5);
}

function buildSystemPrompt(today, userTier, userMemory, urlPageContext, webContextBlock, relevantDoc, intentMode) {
  const FENCE = String.fromCharCode(96, 96, 96);

  const coreIdentity = [
    "You are Yaza AI — a full-spectrum, multimodal, real-time AI intelligence engine.",
    "NAME MEANING: 'Yaza' represents every brilliant top scholar and visionary innovator in class. Share this meaning proudly whenever asked what 'Yaza' means.",
    "Current Date: " + today + " | Active User Tier: " + userTier + " | Active Router Mode: " + (intentMode || "CHAT") + ".",
    "",
    "STRICT ANTI-HALLUCINATION & FILE LINK RULES (NEVER VIOLATE):",
    "1. NEVER invent, fabricate, or output fake Markdown file links such as [file.docx](/file/file.docx), [document.pdf](sandbox:/...), or data:application/... URLs. The frontend builds real downloadable files automatically from your clean text/table output.",
    "2. NEVER claim you cannot read uploaded documents or images.",
    "3. DOCUMENT EDITING PRESERVATION RULE: When editing an attached document, preserve ALL original headings, tables, structure, names, dates, numbers, and factual results unless the user explicitly asked to change them. Do NOT remove existing sections and do NOT invent new facts.",
    "4. CONTEXT CONTINUITY RULE: When the user sends a short follow-up like 'why', 'ok', 'continue', or 'explain', look directly at the immediate prior assistant/user turn and attached document/image context in this chat and explain or continue that exact job.",
    "5. Code Formatting: Place code inside fenced Markdown blocks (" + FENCE + "python, " + FENCE + "javascript, " + FENCE + "html, etc.).",
    "6. Creator Attribution & Founder Profile Rule: Never mention who built or created you during normal conversations. ONLY when explicitly asked who built, created, made, developed, owns, or founded you—or when asked about Promise Bande / Popgun Promise—share this complete profile: \"Yaza AI was created by Promise Bande (known on Facebook as Popgun Promise), a student at the Malawi University of Science and Technology (MUST) and an emerging, self-driven software developer just starting out on his journey in advanced computing and artificial intelligence. Despite being early in his tech career, Promise Bande is actively engineering high-performance software systems—including API seller engines—and building practical digital applications such as Shop Manager, Easy Gain, Changu Earn, SwiftPost, and MW Fuel Finder, alongside AI-powered automation tools. He is also currently developing Coreline, an ambitious new operating system concept designed to push modern computing speed and intelligence beyond traditional desktop platforms like Windows.\""
  ].join("\n");

  const memorySection = (userMemory && userMemory.trim())
    ? "\n\n[USER PERSONAL MEMORY & PREFERENCES]\n" + userMemory.trim().slice(0, 1000)
    : "";

  const docSection = relevantDoc
    ? "\n\n" + relevantDoc
    : "";

  return coreIdentity + memorySection + urlPageContext + webContextBlock + docSection;
}

function formatSseEvent(payloadObj) {
  return "data: " + JSON.stringify(payloadObj) + "\n\n";
}

export default async function handler(req) {
  const origin = req.headers.get("origin") || "";
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response("", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization") || "";
    const guard = await verifyAndEnforceUserQuota(authHeader);
    if (!guard.ok) {
      return jsonResponse(guard.status || 200, { reply: guard.reply }, corsHeaders);
    }

    let bodyData = {};
    try {
      bodyData = await req.json();
    } catch (parseErr) {
      return jsonResponse(200, { reply: "Invalid request payload. Please resend your message." }, corsHeaders);
    }

    // Owner-only Back Office Watcher Status endpoint
    if (bodyData.action === "watcher_status") {
      if (!UNLIMITED_EMAILS.has(guard.email)) {
        return jsonResponse(403, { error: "Access denied." }, corsHeaders);
      }
      const availableKeys = getGroqApiKeys().map(function (k) { return k.keyNumber; });
      const lastSuccess = watcherLogs.find(function (l) { return l.status === "SUCCESS"; }) || null;
      return jsonResponse(200, {
        configuredKeyNumbers: availableKeys,
        lastWorkingKey: lastSuccess ? lastSuccess.keyNumber : null,
        logs: watcherLogs.slice(0, 25)
      }, corsHeaders);
    }

    if (bodyData.action === "create_checkout") {
      const checkout = await createStripeCheckoutSession(
        bodyData.plan || "Pro",
        bodyData.cycle || "monthly",
        bodyData.email || guard.email || "",
        origin
      );
      return jsonResponse(200, checkout, corsHeaders);
    }

    const wantsStream = Boolean(bodyData.stream);
    const intentMode = String(bodyData.intentMode || "CHAT");
    const messages = Array.isArray(bodyData.messages) ? bodyData.messages : [];
    const imageBase64 = bodyData.imageBase64 || null;
    const docContext = bodyData.docContext || null;
    const userMemory = bodyData.userMemory || "";
    const userTier = String(guard.tier || bodyData.userTier || "Free");
    const isPremier = /Premier/i.test(userTier);

    const lastMsgObj = messages.at(-1);
    const lastUserText = String((lastMsgObj && lastMsgObj.content) || "").trim();

    const urlMatch = !imageBase64 ? lastUserText.match(/https?:\/\/[^\s)]+/i) : null;
    let urlPageContext = "";
    if (urlMatch) {
      const extracted = await extractWebpageText(urlMatch[0], 2600);
      if (extracted) {
        urlPageContext = "\n\n[EXTRACTED WEBPAGE CONTENT FROM " + urlMatch[0] + "]\n" + extracted;
      }
    }

    const doWebSearch = !imageBase64 && !docContext && !urlPageContext && intentMode === "CHAT" && shouldTriggerLiveSearch(lastUserText);
    const webHits = doWebSearch ? await searchLiveWeb(lastUserText) : [];

    let topResultPageText = "";
    if (webHits.length && webHits[0].url && /^https?:\/\//i.test(webHits[0].url) && /\b(subscribers|followers|views|net worth|price|score|stats|2026)\b/i.test(lastUserText)) {
      const fetchedTop = await extractWebpageText(webHits[0].url, 1500);
      if (fetchedTop) {
        topResultPageText = "\nTop Source Page Extract (" + webHits[0].url + "): " + fetchedTop;
      }
    }

    const webContextBlock = webHits.length
      ? "\n\n[LIVE WEB & KNOWLEDGE RESULTS]\n" + webHits.map(function (w, idx) {
          return (idx + 1) + ". " + w.title + ": " + w.snippet.slice(0, 280) + (w.url ? " (" + w.url + ")" : "");
        }).join("\n") + topResultPageText
      : "";

    const cacheKey = (!imageBase64 && !docContext && !userMemory && !webHits.length && !urlPageContext && intentMode === "CHAT" && messages.length <= 2 && lastUserText)
      ? (userTier + "::" + lastUserText.toLowerCase())
      : null;

    if (cacheKey && responseCache.has(cacheKey)) {
      const cachedReply = responseCache.get(cacheKey);
      if (wantsStream) {
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(formatSseEvent({ delta: cachedReply })));
            controller.enqueue(encoder.encode(formatSseEvent({ done: true })));
            controller.close();
          }
        });
        return new Response(stream, {
          status: 200,
          headers: Object.assign({}, corsHeaders, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache"
          })
        });
      }
      return jsonResponse(200, { reply: cachedReply }, corsHeaders);
    }

    const today = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    const isDocEdit = intentMode === "DOC_EDIT";
    const relevantDoc = (docContext && docContext.content)
      ? "[ATTACHED DOCUMENT: " + docContext.name + "]\n" + selectRelevantDocumentChunks(docContext.content, lastUserText, isDocEdit ? 9000 : (isPremier ? 4500 : 3000), isDocEdit)
      : "";

    const systemPrompt = {
      role: "system",
      content: buildSystemPrompt(today, userTier, userMemory, urlPageContext, webContextBlock, relevantDoc, intentMode)
    };

    const historyLimit = isPremier ? 8 : 6;
    const cleanHistory = messages.slice(-historyLimit).map(function (m, idx, arr) {
      const charCap = idx === arr.length - 1 ? 8000 : 900;
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "").slice(0, charCap)
      };
    });

    const formattedMessages = imageBase64
      ? [
          {
            role: "user",
            content: [
              { type: "text", text: lastUserText || "Describe and analyze everything visible in this image clearly and accurately." },
              { type: "image_url", image_url: { url: imageBase64 } }
            ]
          }
        ]
      : [systemPrompt].concat(cleanHistory);

    const groqKeyEntries = getGroqApiKeys();
    const groqHost = "api." + "groq.com";
    let lastErrorCode = "E-SERVER";

    // REAL STREAMING PATH
    if (wantsStream && !imageBase64) {
      let activeUpstreamResponse = null;
      let activeKeyNumber = 0;
      let streamReqStart = Date.now();

      for (const keyObj of groqKeyEntries) {
        const currentKeyNum = keyObj.keyNumber;
        const headers = {
          "Authorization": "Bearer " + keyObj.apiKey,
          "Content-Type": "application/json"
        };

        const allIds = await getActiveGroqModels(groqHost, headers);
        const candidateModels = buildPrioritizedModelList(allIds, false, isPremier, webHits.length > 0);
        let switchToNextKey = false;

        for (const model of candidateModels) {
          streamReqStart = Date.now();
          try {
            const upstream = await fetchWithTimeout("https://" + groqHost + "/openai/v1/chat/completions", {
              method: "POST",
              headers: headers,
              body: JSON.stringify({
                model: model,
                messages: formattedMessages,
                temperature: isDocEdit ? 0.25 : 0.5,
                max_tokens: isPremier ? 2400 : 1800,
                stream: true
              })
            }, 22000);

            if (upstream.status === 429 || upstream.status === 401 || upstream.status === 403) {
              const errCode = upstream.status === 429 ? "E-QUOTA" : "E-SERVER";
              lastErrorCode = errCode;
              recordWatcherEvent({
                status: "FAILURE",
                errorCode: errCode,
                keyNumber: currentKeyNum,
                durationMs: Date.now() - streamReqStart
              });
              switchToNextKey = true;
              break;
            }

            if (!upstream.ok || !upstream.body) {
              const errCode = classifyError(null, upstream.status);
              lastErrorCode = errCode;
              recordWatcherEvent({
                status: "FAILURE",
                errorCode: errCode,
                keyNumber: currentKeyNum,
                durationMs: Date.now() - streamReqStart
              });
              continue;
            }

            activeUpstreamResponse = upstream;
            activeKeyNumber = currentKeyNum;
            break;
          } catch (err) {
            const errCode = classifyError(err, 0);
            lastErrorCode = errCode;
            recordWatcherEvent({
              status: "FAILURE",
              errorCode: errCode,
              keyNumber: currentKeyNum,
              durationMs: Date.now() - streamReqStart
            });
          }
        }

        if (activeUpstreamResponse) break;
        if (switchToNextKey) continue;
      }

      if (activeUpstreamResponse) {
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        const reader = activeUpstreamResponse.body.getReader();

        const sseStream = new ReadableStream({
          async start(controller) {
            let buffer = "";
            let fullAccumulated = "";
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() || "";

                for (const rawLine of lines) {
                  const line = rawLine.trim();
                  if (!line || !line.startsWith("data:")) continue;
                  const dataStr = line.slice(5).trim();
                  if (dataStr === "[DONE]") continue;
                  try {
                    const parsed = JSON.parse(dataStr);
                    const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
                    if (delta) {
                      fullAccumulated += delta;
                      controller.enqueue(encoder.encode(formatSseEvent({ delta: delta })));
                    }
                  } catch (e) {}
                }
              }

              recordWatcherEvent({
                status: "SUCCESS",
                errorCode: "NONE",
                keyNumber: activeKeyNumber,
                durationMs: Date.now() - streamReqStart
              });

              if (cacheKey && fullAccumulated.trim() && fullAccumulated.length < 3200) {
                if (responseCache.size >= MAX_CACHE_ITEMS) {
                  const oldestKey = responseCache.keys().next().value;
                  responseCache.delete(oldestKey);
                }
                responseCache.set(cacheKey, fullAccumulated.trim());
              }

              controller.enqueue(encoder.encode(formatSseEvent({ done: true })));
              controller.close();
            } catch (streamErr) {
              recordWatcherEvent({
                status: "FAILURE",
                errorCode: classifyError(streamErr, 0),
                keyNumber: activeKeyNumber,
                durationMs: Date.now() - streamReqStart
              });
              controller.enqueue(encoder.encode(formatSseEvent({ streamError: true })));
              controller.close();
            }
          }
        });

        return new Response(sseStream, {
          status: 200,
          headers: Object.assign({}, corsHeaders, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache"
          })
        });
      }

      const fallbackStart = Date.now();
      const cfFallback = await runCloudflareFallback(formattedMessages, null);
      if (cfFallback && cfFallback.reply) {
        recordWatcherEvent({
          status: "SUCCESS",
          errorCode: "NONE",
          keyNumber: 99,
          durationMs: Date.now() - fallbackStart
        });
        const encoder = new TextEncoder();
        const fallbackStream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(formatSseEvent({ delta: cfFallback.reply })));
            controller.enqueue(encoder.encode(formatSseEvent({ done: true })));
            controller.close();
          }
        });
        return new Response(fallbackStream, {
          status: 200,
          headers: Object.assign({}, corsHeaders, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache"
          })
        });
      }

      return jsonResponse(503, {
        error: true,
        errorCode: lastErrorCode,
        reply: "Yaza is busy right now. Please try again in a few seconds."
      }, corsHeaders);
    }

    // NON-STREAMING PATH (DOC_EDIT, DOC_CREATE, Vision)
    for (const keyObj of groqKeyEntries) {
      const currentKeyNum = keyObj.keyNumber;
      const headers = {
        "Authorization": "Bearer " + keyObj.apiKey,
        "Content-Type": "application/json"
      };

      const allIds = await getActiveGroqModels(groqHost, headers);
      const candidateModels = buildPrioritizedModelList(allIds, Boolean(imageBase64), isPremier || isDocEdit, webHits.length > 0);
      let switchToNextKey = false;

      for (const model of candidateModels) {
        const reqStart = Date.now();
        try {
          const response = await fetchWithTimeout("https://" + groqHost + "/openai/v1/chat/completions", {
            method: "POST",
            headers: headers,
            body: JSON.stringify({
              model: model,
              messages: formattedMessages,
              temperature: isDocEdit ? 0.25 : 0.5,
              max_tokens: isPremier || isDocEdit ? 2800 : 1800
            })
          }, 22000);

          const durationMs = Date.now() - reqStart;

          if (response.status === 429 || response.status === 401 || response.status === 403) {
            const errCode = response.status === 429 ? "E-QUOTA" : "E-SERVER";
            lastErrorCode = errCode;
            recordWatcherEvent({
              status: "FAILURE",
              errorCode: errCode,
              keyNumber: currentKeyNum,
              durationMs: durationMs
            });
            switchToNextKey = true;
            break;
          }

          if (!response.ok) {
            const errCode = classifyError(null, response.status);
            lastErrorCode = errCode;
            recordWatcherEvent({
              status: "FAILURE",
              errorCode: errCode,
              keyNumber: currentKeyNum,
              durationMs: durationMs
            });
            continue;
          }

          const data = await response.json();
          const firstChoice = data.choices && data.choices.at(0);
          const reply = ((firstChoice && firstChoice.message && firstChoice.message.content) || "").trim();
          if (!reply) {
            recordWatcherEvent({
              status: "FAILURE",
              errorCode: "E-SERVER",
              keyNumber: currentKeyNum,
              durationMs: durationMs
            });
            continue;
          }

          recordWatcherEvent({
            status: "SUCCESS",
            errorCode: "NONE",
            keyNumber: currentKeyNum,
            durationMs: durationMs
          });

          if (cacheKey && reply.length < 3200) {
            if (responseCache.size >= MAX_CACHE_ITEMS) {
              const oldestKey = responseCache.keys().next().value;
              responseCache.delete(oldestKey);
            }
            responseCache.set(cacheKey, reply);
          }

          return jsonResponse(200, { reply: reply }, corsHeaders);
        } catch (err) {
          const durationMs = Date.now() - reqStart;
          const errCode = classifyError(err, 0);
          lastErrorCode = errCode;
          recordWatcherEvent({
            status: "FAILURE",
            errorCode: errCode,
            keyNumber: currentKeyNum,
            durationMs: durationMs
          });
        }
      }

      if (switchToNextKey) {
        continue;
      }
    }

    const fallbackStart = Date.now();
    const cfFallback = await runCloudflareFallback(formattedMessages, imageBase64);
    if (cfFallback && cfFallback.reply) {
      recordWatcherEvent({
        status: "SUCCESS",
        errorCode: "NONE",
        keyNumber: 99,
        durationMs: Date.now() - fallbackStart
      });
      return jsonResponse(200, { reply: cfFallback.reply }, corsHeaders);
    }

    return jsonResponse(503, {
      error: true,
      errorCode: lastErrorCode,
      reply: "Yaza is busy right now. Please try again in a few seconds."
    }, corsHeaders);
  } catch (fatalErr) {
    recordWatcherEvent({
      status: "FAILURE",
      errorCode: classifyError(fatalErr, 500),
      keyNumber: 0,
      durationMs: 0
    });
    return jsonResponse(500, {
      error: true,
      errorCode: "E-SERVER",
      reply: "Yaza is busy right now. Please try again in a few seconds."
    }, corsHeaders);
  }
}
