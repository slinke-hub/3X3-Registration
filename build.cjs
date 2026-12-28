// Keep index.html usable directly for local development. Production loads two
// content-addressed files in the same order as the original styles and scripts.
const { readFileSync, writeFileSync, mkdirSync, cpSync } = require("node:fs");
const { createHash } = require("node:crypto");
const { Script } = require("node:vm");
const read = (file) => readFileSync(file, "utf8");
mkdirSync("dist/bundles", { recursive: true });
cpSync("assets", "dist/assets", { recursive: true });

let html = read("index.html");
function bundle(pattern, extension, tag) {
  const files = [...html.matchAll(pattern)].map(match => match[1]);
  if (!files.length) throw Error("No " + extension + " assets in index.html");
  let source = files.map(read).join(extension === "js" ? "\n;\n" : "\n");
  if (extension === "js") new Script(source);
  else source = source.replace(/url\((["']?)assets\//g, "url($1../assets/");
  const id = createHash("sha256").update(source).digest("hex").slice(0, 16);
  const url = "bundles/court-" + id + "." + extension;
  writeFileSync("dist/" + url, source);
  let first = true;
  html = html.replace(pattern, () => {
    if (!first) return "";
    first = false;
    return tag(url);
  });
}
bundle(/<link rel="stylesheet" href="([^"]+\.css)" \/>/g, "css", url => `<link rel="stylesheet" href="${url}" />`);
bundle(/<script defer src="([^"]+\.js)"><\/script>/g, "js", url => `<script defer src="${url}"></script>`);
writeFileSync("dist/index.html", html.replace(/\n +\n/g, "\n"));
