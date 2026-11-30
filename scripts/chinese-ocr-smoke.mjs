import assert from "node:assert/strict";
import { access, mkdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createWorker } from "tesseract.js";
import { parseReceiptAmount } from "../src/shared/receipt-parser.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactDirectory = path.resolve(process.env.OCR_SMOKE_DIR ?? path.join(homedir(), ".cache/chengdu-family-budget-ocr"));
const fontPath = path.resolve(process.env.CJK_FONT_PATH ?? path.join(artifactDirectory, "NotoSansCJKsc-Regular.otf"));
const imagePath = path.join(artifactDirectory, "chinese-receipt.png");
const ocrDirectory = path.join(root, "dist/client/ocr");
const fontUrl = "https://raw.githubusercontent.com/notofonts/noto-cjk/refs/heads/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf";
const pythonExecutable = process.env.PYTHON ?? "python3";

await mkdir(artifactDirectory, { recursive: true });
try {
  await access(fontPath);
} catch {
  const response = await fetch(fontUrl);
  if (!response.ok) throw new Error(`Could not download Noto CJK font: HTTP ${response.status}`);
  const font = Buffer.from(await response.arrayBuffer());
  if (font.byteLength < 1_000_000) throw new Error("Downloaded font file is unexpectedly small");
  await writeFile(fontPath, font);
}

for (const file of [path.join(ocrDirectory, "lang/chi_sim.traineddata.gz"), path.join(ocrDirectory, "lang/eng.traineddata.gz")]) {
  await access(file);
}

const python = String.raw`
from PIL import Image, ImageDraw, ImageFont
import sys

font = ImageFont.truetype(sys.argv[1], 38)
image = Image.new("RGB", (900, 430), "white")
draw = ImageDraw.Draw(image)
lines = ["蓉城便利店", "商品合计 38.00", "优惠 5.00", "实付金额 33.00", "现金 50.00", "找零 17.00"]
for index, line in enumerate(lines):
    draw.text((32, 24 + index * 62), line, font=font, fill="#111111")
image.save(sys.argv[2], format="PNG")
`;
const generated = spawnSync(pythonExecutable, ["-c", python, fontPath, imagePath], { encoding: "utf8" });
if (generated.status !== 0) throw new Error(generated.stderr || "Could not generate Chinese receipt image");

const worker = await createWorker("eng+chi_sim", 1, {
  corePath: ocrDirectory,
  langPath: path.join(ocrDirectory, "lang"),
  cacheMethod: "none",
});
try {
  const { data } = await worker.recognize(imagePath);
  const parsed = parseReceiptAmount(data.text);
  console.log(`Chinese OCR output: ${JSON.stringify(data.text)}`);
  console.log(`Parser result: ${parsed.status}, ${parsed.amountCents} cents`);
  assert.equal(parsed.status, "found");
  assert.equal(parsed.amountCents, 3300);
  console.log("Assertion passed: parsed Chinese receipt total is 3300 cents");
  console.log(`Artifacts: ${imagePath} (${(await stat(imagePath)).size} bytes), font ${fontPath}`);
} finally {
  await worker.terminate();
}
