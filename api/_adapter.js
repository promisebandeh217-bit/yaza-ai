module.exports = async function runAdapter(modulePromise, req, res) {
  let mod;
  try {
    mod = await modulePromise;
  } catch (err) {
    res.status(500).json({ error: "Failed to load function: " + (err.message || err) });
    return;
  }

  const netlifyHandler =
    (mod && mod.handler) ||
    (mod && mod.default && mod.default.handler) ||
    (typeof (mod && mod.default) === "function" ? mod.default : null);

  if (typeof netlifyHandler !== "function") {
    res.status(500).json({ error: "Handler export not found in function module" });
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
    queryStringParameters[k] = v;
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

    const body = result && result.body;
    if (body && typeof body.getReader === "function") {
      res.status(statusCode);
      const reader = body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      res.end();
      return;
    }

    res.status(statusCode).send(body || "");
  } catch (err) {
    res.status(500).json({ error: err.message || "Function error" });
  }
};
