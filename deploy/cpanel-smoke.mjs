import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { setTimeout } from "node:timers/promises";

const port = process.env.CPANEL_SMOKE_PORT || "3100";
const base = `http://127.0.0.1:${port}`;
const probePath = process.env.CPANEL_SMOKE_PATH || "/";
const app = spawn(process.execPath, ["--disable-wasm-trap-handler", path.join(process.argv[2], "app.js")], {
  stdio: "inherit",
  env: { ...process.env, PORT: port },
});
const closed = once(app, "close");

function request(route) {
  return fetch(`${base}${route}`, { redirect: "manual", signal: AbortSignal.timeout(8_000) });
}

try {
  let page;
  const deadline = Date.now() + 30_000;
  while (!page && Date.now() < deadline) {
    assert.equal(app.exitCode, null, "The standalone server exited before serving requests");
    page = await request(probePath).catch(() => undefined);
    if (!page) await setTimeout(250);
  }
  assert.ok(page, "The standalone server did not start");
  assert.equal(page.status, 200, probePath);
  const html = await page.text();
  assert.ok(html.length > 0, "Expected a nonempty response");

  const stylesheet = html.match(/href="(\/_next\/static\/[^"\s]+\.css(?:\?[^"\s]*)?)"/);
  if (stylesheet) {
    assert.equal((await request(stylesheet[1])).status, 200, stylesheet[1]);
  }

  const health = await request("/api/health");
  assert.equal(health.status, 200, "/api/health");
  const healthData = await health.json();
  assert.equal(healthData.ok, true, "Expected health endpoint ok: true");

  const listings = await request("/api/listings?limit=5");
  assert.equal(listings.status, 200, "/api/listings");
  const listingsData = await listings.json();
  assert.ok(Array.isArray(listingsData.listings), "Expected listings array");
  for (const item of listingsData.listings) {
    assert.equal(item.phone, null, "Seller phone must stay hidden on public API");
  }

  console.log("Verified standalone startup, MariaDB queries, and masked seller contact");
} finally {
  app.kill();
  await closed;
}
