module.exports = async function runAdapter(netlifyHandler, req, res) {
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
    res.status(statusCode).send((result && result.body) || "");
  } catch (err) {
    res.status(500).json({ error: err.message || "Function error" });
  }
};
