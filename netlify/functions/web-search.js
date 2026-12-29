const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

function respond(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body)
  };
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTavilyWithRetry(url, options) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetchWithTimeout(url, options, 15000);
      if (response.status >= 500 && attempt === 0) {
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt === 1) {
        throw lastError;
      }
    }
  }
  throw lastError || new Error("Request failed");
}

exports.handler = async function (event) {
  if (event.httpMethod === "OPTIONS") {
    return respond(200, { ok: true });
  }

  if (event.httpMethod !== "POST") {
    return respond(405, { error: "Method not allowed" });
  }

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    return respond(500, { error: "Web search not configured" });
  }

  let parsed = {};
  try {
    parsed = event.body ? JSON.parse(event.body) : {};
  } catch (_) {
    return respond(400, { error: "Invalid JSON body" });
  }

  const rawQuery = parsed && typeof parsed.query === "string" ? parsed.query : "";
  const query = String(rawQuery).trim().slice(0, 400).trim();
  if (!query) {
    return respond(400, { error: "Query is required" });
  }

  const requestOptions = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: 5,
      include_answer: false
    })
  };

  try {
    const response = await fetchTavilyWithRetry("https://tavily.com", requestOptions);

    if (!response.ok) {
      return respond(502, { error: "Web search service unavailable" });
    }

    const data = await response.json();
    const rawResults = Array.isArray(data && data.results) ? data.results : [];

    const results = rawResults
      .filter((item) => item && item.url)
      .map((item) => ({
        title: String(item.title || item.url),
        url: String(item.url),
        content: String(item.content || "")
      }));

    return respond(200, { results });
  } catch (_) {
    return respond(502, { error: "Web search failed" });
  }
};
