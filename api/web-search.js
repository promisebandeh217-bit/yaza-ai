const runAdapter = require("./_adapter.js");
module.exports = (req, res) => runAdapter(import("../netlify/functions/web-search.js"), req, res);
