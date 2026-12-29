const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

function respond(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body)
  };
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: "GET",
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPixabayWithRetry(url) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetchWithTimeout(url, 10000);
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

  if (event.httpMethod !== "GET" && event.httpMethod !== "POST") {
    return respond(405, { error: "Method not allowed" });
  }

  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    return respond(500, { error: "Image search not configured" });
  }

  let rawQuery = "";
  if (event.httpMethod === "GET") {
    rawQuery = (event.queryStringParameters && event.queryStringParameters.q) || "";
  } else {
    try {
      const parsed = event.body ? JSON.parse(event.body) : {};
      rawQuery = parsed && typeof parsed.query === "string" ? parsed.query : "";
    } catch (_) {
      return respond(400, { error: "Invalid JSON body" });
    }
  }

  const query = String(rawQuery).trim().slice(0, 100).trim();
  if (!query) {
    return respond(400, { error: "Query is required" });
  }

  const params = new URLSearchParams({
    key: apiKey.trim(),
    q: query,
    image_type: "photo",
    safesearch: "true",
    per_page: "6"
  });

  const apiUrl = `https://pixabay.com{params.toString()}`;

  try {
    const response = await fetchPixabayWithRetry(apiUrl);

    if (!response.ok) {
      return respond(502, { error: "Image search service unavailable" });
    }

    const data = await response.json();
    const hits = Array.isArray(data && data.hits) ? data.hits : [];

    const images = hits
      .filter((item) => item && (item.webformatURL || item.largeImageURL))
      .map((item) => ({
        url: String(item.webformatURL || item.largeImageURL),
        largeUrl: String(item.largeImageURL || item.webformatURL),
        alt: String(item.tags || query),
        photographer: String(item.user || "Pixabay Creator"),
        sourceUrl: String(item.pageURL || "https://pixabay.com/")
      }));

    return respond(200, { images });
  } catch (_) {
    return respond(502, { error: "Image search failed" });
  }
};
