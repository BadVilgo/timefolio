import { build } from "esbuild";
import { mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
// Only public browser configuration. Never use a secret or service_role key here.
const production = process.env.VERCEL_ENV === "production";
const configuredUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
const configuredKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
const defaultUrl = "https://yjwsoxmmdkbpxopjmcod.supabase.co";
const defaultKey = "sb_publishable__Be3LBoaKGwdTdemNVmbrg_7Dlx8p9l";
const url = configuredUrl || (production ? defaultUrl : "");
const key =
  configuredKey || (production && url === defaultUrl ? defaultKey : "");
if (
  !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url || "") ||
  !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key || "")
)
  throw Error(
    "Sprawdź SUPABASE_URL i SUPABASE_PUBLISHABLE_KEY w Vercel. Użyj klucza sb_publishable_.",
  );
await mkdir("dist", { recursive: true });
await build({
  stdin: {
    contents:
      "import * as zip from 'fflate';import html2canvas from 'html2canvas';window.archive=zip;window.snapshot=html2canvas;import {createClient} from '@supabase/supabase-js'; window.returnType=new URLSearchParams(location.hash.slice(1)).get('type');window.cloud=createClient(" +
      JSON.stringify(url) +
      "," +
      JSON.stringify(key) +
      ",{auth:{detectSessionInUrl:true}});",
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  outfile: "dist/client.js",
});
await copyFile("docs/os-czasu.png", "dist/preview.png");
const assets = [
  "index.html",
  "logo.svg",
  "robots.txt",
  "sitemap.xml",
  "timefolio-share.png",
  "app.css",
  "app.js",
  "projects.js",
  "timeline.js",
  "editor.js",
  "workspace.js",
  "calendar.js",
  "today.js",
  "reports.js",
  "display.js",
  "welcome.js",
  "maps.js",
  "safety.js",
  "exports.js",
  "icon-192.png",
  "icon-512.png",
  "manifest.webmanifest",
  "account.js",
];
for (const file of assets) await copyFile("src/" + file, "dist/" + file);

import { createHash } from "node:crypto";
import { english } from "./scripts/english.mjs";
const translated = [];
for (const name of assets.filter(
  (n) => n.endsWith(".js") || n === "index.html",
)) {
  const target = name === "index.html" ? "en.html" : "en-" + name;
  translated.push(target);
  await writeFile(
    "dist/" + target,
    english(await readFile("src/" + name, "utf8"), name),
  );
}
const shell = [...translated, ...assets, "client.js", "preview.png"];
const hash = createHash("sha256");
for (const file of shell) {
  const bytes = await readFile("dist/" + file);
  hash.update(
    file.endsWith(".png") ? bytes : bytes.toString().replaceAll("\r", ""),
  );
}
await writeFile(
  "dist/sw.js",
  (await readFile("src/sw.js", "utf8"))
    .replace("VERSION", hash.digest("hex").slice(0, 16))
    .replace("ASSETS", JSON.stringify(["/", ...shell.map((n) => "/" + n)])),
);
