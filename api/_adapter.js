module.exports = async function runAdapter(modulePromise, req, res) {
  let mod;
  try {
    mod = await modulePromise;
  } catch (err) {
    res.status(500).json({ error: "Failed to load function: " + (err.message || err) });
    return;
  }

  const fn =
    (mod && mod.handler) ||
    (mod && mod.default && mod.default.handler) ||
    (typeof (mod && mod.default) === "function" ? mod.default : null);

  if (typeof fn !== "function") {
    res.status(500).json({ error: "Handler export not found in function module" });
    return;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const rawBuffer = Buffer.concat(chunks);
  const rawBody = rawBuffer.toString("utf8");

  const fullUrl = `https://${req.headers.host || "localhost"}${req.url || "/"}`;

  // Web-standard Fetch Request/Response handler (used by chat.js: export default async function handler(req))
  if (mod && typeof mod.default === "function" && !mod.handler) {
    try {
      const fetchHeaders = new Headers();
      Object.entries(req.headers || {}).forEach(([k, v]) => {
        if (Array.isArray(v)) fetchHeaders.set(k, v.join(", "));
        else if (v !== undefined) fetchHeaders.set(k, String(v));
      });

      const method = req.method || "GET";
      const webReq = new Request(fullUrl, {
        method,
        headers: fetchHeaders,
        body: method === "GET" || method === "HEAD" ? undefined : rawBuffer
      });

      const webRes = await fn(webReq, {});
      res.status(webRes.status || 200);
      webRes.headers.forEach((v, k) => {
        res.setHeader(k, v);
      });

      if (webRes.body && typeof webRes.body.getReader === "function") {
        const reader = webRes.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) res.write(Buffer.from(value));
        }
        res.end();
        return;
      }

      const textOut = await webRes.text();
      res.send(textOut);
      return;
    } catch (err) {
      res.status(500).json({ error: err.message || "Web handler error" });
      return;
    }
  }

  // Legacy Netlify (event, context) handler (used by image-search.js & web-search.js)
  const urlObj = new URL(fullUrl);
  const queryStringParameters = {};
  urlObj.searchParams.forEach((v, k) => {
    if (k !== "fn") queryStringParameters[k] = v;
  });

  const event = {
    httpMethod: req.method || "GET",
    headers: req.headers || {},
    path: urlObj.pathname,
    queryStringParameters,
    body: rawBody || null,
    isBase64Encoded: false
  };

  try {
    const result = await fn(event, {});
    const statusCode = (result && result.statusCode) || 200;
    const headers = (result && result.headers) || {};
    Object.entries(headers).forEach(([k, v]) => {
      if (v !== undefined) res.setHeader(k, v);
    });
    res.status(statusCode).send((result && result.body) || "");
  } catch (err) {
    res.status(500).json({ error: err.message || "Function error" });
  }
};
