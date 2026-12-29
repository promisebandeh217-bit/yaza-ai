export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  const fnName = String((req.query && req.query.fn) || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!fnName) {
    res.status(400).json({ error: "Missing function name" });
    return;
  }

  let mod;
  try {
    mod = await import(`../netlify/functions/${fnName}.js`);
  } catch (e) {
    res.status(404).json({ error: `Function ${fnName} not found` });
    return;
  }

  const netlifyHandler = mod.handler || (mod.default && mod.default.handler);
  if (typeof netlifyHandler !== "function") {
    res.status(500).json({ error: "Invalid function handler" });
    return;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const rawBody = Buffer.concat(chunks).toString("utf8");

  const urlObj = new URL(req.url || "/", `https://${req.headers.host || "localhost"}`);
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
    const result = await netlifyHandler(event, {});
    const statusCode = (result && result.statusCode) || 200;
    const headers = (result && result.headers) || {};
    Object.entries(headers).forEach(([k, v]) => {
      if (v !== undefined) res.setHeader(k, v);
    });
    res.status(statusCode).send((result && result.body) || "");
  } catch (err) {
    res.status(500).json({ error: err.message || "Function execution failed" });
  }
}
