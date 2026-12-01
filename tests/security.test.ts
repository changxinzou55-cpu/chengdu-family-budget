import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import type Database from "better-sqlite3";
import { createApp } from "../src/server/app";
import { openDatabase } from "../src/server/database";

type Environment = { baseUrl: string; database: Database.Database; server: Server; directory: string };
const environments: Environment[] = [];

async function environment(serveMap = false): Promise<Environment> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "chengdu-family-security-"));
  const db = openDatabase(path.join(directory, "ledger.sqlite"));
  const app = createApp(db);
  if (serveMap) app.use(express.static(path.resolve("public"), { index: false }));
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const result = { baseUrl: "http://127.0.0.1:" + address.port, database: db, server, directory };
  environments.push(result);
  return result;
}

afterEach(async () => {
  for (const current of environments.splice(0)) {
    current.server.closeAllConnections();
    await new Promise<void>((resolve) => current.server.close(() => resolve()));
    current.database.close();
    await rm(current.directory, { recursive: true, force: true });
  }
});

async function createHousehold(env: Environment) {
  const response = await fetch(env.baseUrl + "/api/households", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "周家", householdSize: 2, memberNames: ["我", "家人"], monthlyBudget: "5000" }),
  });
  assert.equal(response.status, 201);
  return await response.json() as { household: { id: string }; accessCode: string };
}

test("sets security headers on api responses", async () => {
  const env = await environment();
  const response = await fetch(env.baseUrl + "/api/health");
  assert.equal(response.status, 200);
  const csp = response.headers.get("content-security-policy") ?? "";
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /worker-src 'self' blob:/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.ok((response.headers.get("permissions-policy") ?? "").includes("camera=()"));
  assert.equal(response.headers.get("strict-transport-security"), null);
});

test("redirects to https when required, except the health check", async () => {
  process.env.REQUIRE_HTTPS = "true";
  try {
    const env = await environment();
    const redirected = await fetch(env.baseUrl + "/api/household", { redirect: "manual" });
    assert.equal(redirected.status, 301);
    assert.ok((redirected.headers.get("location") ?? "").startsWith("https://"));
    assert.match(redirected.headers.get("strict-transport-security") ?? "", /max-age=15552000/);
    const health = await fetch(env.baseUrl + "/api/health", { redirect: "manual" });
    assert.equal(health.status, 200);
    const forwarded = await fetch(env.baseUrl + "/api/household", {
      redirect: "manual",
      headers: { "x-forwarded-proto": "https" },
    });
    assert.equal(forwarded.status, 401);
  } finally {
    delete process.env.REQUIRE_HTTPS;
  }
});

test("rotating the access code invalidates the old code and accepts the new one", async () => {
  const env = await environment();
  const created = await createHousehold(env);
  const rotate = await fetch(env.baseUrl + "/api/household/rotate-code", {
    method: "POST",
    headers: { Authorization: "Bearer " + created.accessCode },
  });
  assert.equal(rotate.status, 200);
  const rotated = await rotate.json() as { accessCode: string };
  assert.match(rotated.accessCode, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(rotated.accessCode, created.accessCode);

  const oldCode = await fetch(env.baseUrl + "/api/household", {
    headers: { Authorization: "Bearer " + created.accessCode },
  });
  assert.equal(oldCode.status, 401);
  const newCode = await fetch(env.baseUrl + "/api/household", {
    headers: { Authorization: "Bearer " + rotated.accessCode },
  });
  assert.equal(newCode.status, 200);
});

test("rotation requires authentication", async () => {
  const env = await environment();
  await createHousehold(env);
  const response = await fetch(env.baseUrl + "/api/household/rotate-code", { method: "POST" });
  assert.equal(response.status, 401);
});

test("isolates the spending map's providers and allows only same-origin framing", async () => {
  const env = await environment(true);
  const map = await fetch(env.baseUrl + "/spending-map/index.html");
  assert.equal(map.status, 200);
  assert.match(await map.text(), /<script defer src="\.\/map\.js(?:\?v=\d+)?">/);
  const csp = map.headers.get("content-security-policy") ?? "";
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /img-src 'self' data: https:\/\/tile\.openstreetmap\.org;/);
  assert.match(csp, /connect-src 'self' https:\/\/overpass-api\.de https:\/\/overpass\.private\.coffee https:\/\/prices\.openfoodfacts\.org;/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.equal(map.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.match(map.headers.get("permissions-policy") ?? "", /geolocation=\(self\)/);
  const api = await fetch(env.baseUrl + "/api/health");
  assert.match(api.headers.get("permissions-policy") ?? "", /geolocation=\(\)/);
  assert.doesNotMatch(api.headers.get("content-security-policy") ?? "", /openstreetmap|openfoodfacts|overpass/);
});
