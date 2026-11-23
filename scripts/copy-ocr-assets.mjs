import { cp, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist/client/ocr");
const nodeModules = path.join(root, "node_modules");
await mkdir(path.join(output, "lang"), { recursive: true });

const workerRoot = path.join(nodeModules, "tesseract.js/dist");
await cp(path.join(workerRoot, "worker.min.js"), path.join(output, "worker.min.js"));

const coreRoot = path.join(nodeModules, "tesseract.js-core");
const coreFiles = (await readdir(coreRoot)).filter((name) => /^tesseract-core.*\.(?:js|wasm)$/.test(name));
for (const name of coreFiles) {
  await cp(path.join(coreRoot, name), path.join(output, name));
}

for (const language of ["chi_sim", "eng"]) {
  const packageRoot = path.join(nodeModules, `@tesseract.js-data/${language}`);
  const versions = await readdir(packageRoot);
  const dataFile = versions
    .sort((a, b) => Number(b.includes("best_int")) - Number(a.includes("best_int")))
    .flatMap((version) => [
      path.join(packageRoot, version, `${language}.traineddata.gz`),
      path.join(packageRoot, version, `${language}.traineddata`),
    ])
    .find((file) => file.endsWith(".gz"));
  if (!dataFile) throw new Error(`Missing compressed ${language} OCR data`);
  await cp(dataFile, path.join(output, "lang", `${language}.traineddata.gz`));
}

console.log(`Copied local OCR worker, core and language data to ${path.relative(root, output)}`);
