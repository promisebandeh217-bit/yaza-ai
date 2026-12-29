const fn = require("../netlify/functions/web-search.js");
const runAdapter = require("./_adapter.js");
module.exports = (req, res) => runAdapter(fn.handler, req, res);
