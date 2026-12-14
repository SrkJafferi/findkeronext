const { readFileSync } = require("node:fs");
const path = require("node:path");

if (process.env.DATA_DIR && !path.isAbsolute(process.env.DATA_DIR)) {
  throw new Error("DATA_DIR must be absolute when configured in cPanel Application Manager");
}

const releaseName = readFileSync(path.join(__dirname, "current-release"), "utf8").trim();
if (!/^release-[0-9a-f]{12}-[a-zA-Z0-9]+$/.test(releaseName)) {
  throw new Error("Invalid cPanel release name");
}

// Passenger intercepts the first HTTP listener in this process.
process.env.HOSTNAME = "127.0.0.1";
require(path.join(__dirname, "releases", releaseName, "server.js"));
