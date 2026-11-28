import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const root = "docs";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const files = fs.readdirSync(root, { recursive: true })
  .filter((name) => name !== "sw.js" && !name.startsWith(".") && fs.statSync(path.join(root, name)).isFile())
  .sort();
const manifest = Object.fromEntries(files.map((name) => [name, digest(fs.readFileSync(path.join(root, name)))]));
const runtime = fs.readFileSync(new URL("./offline-worker.js", import.meta.url), "utf8");
const revision = digest(JSON.stringify(manifest) + runtime).slice(0, 16);
fs.writeFileSync(path.join(root, "sw.js"),
  'const revision = ' + JSON.stringify(revision) + ';\nconst files = ' + JSON.stringify(manifest) + ';\n' + runtime);
fs.writeFileSync(path.join(root, ".nojekyll"), "");
