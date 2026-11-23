import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app";
import { openDatabase } from "./database";

process.umask(0o077);
const app = createApp(openDatabase());
const outputDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientDirectory = path.resolve(outputDirectory, "../client");

if (existsSync(path.join(clientDirectory, "index.html"))) {
  app.use(express.static(clientDirectory, { index: false, maxAge: "1h" }));
  app.get(/.*/, (request, response, next) => {
    if (request.path.startsWith("/api/")) return next();
    response.sendFile(path.join(clientDirectory, "index.html"));
  });
}

const port = Number(process.env.PORT ?? (process.env.NODE_ENV === "production" ? 5173 : 5174));
app.listen(port, "127.0.0.1", () => {
  console.log(`蓉城家账 server listening on http://127.0.0.1:${port}`);
});
