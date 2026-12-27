import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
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
      "import {createClient} from '@supabase/supabase-js'; window.returnType=new URLSearchParams(location.hash.slice(1)).get('type');window.cloud=createClient(" +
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
for (const file of [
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
  "workspace.js","account.js",
])
  await copyFile("src/" + file, "dist/" + file);
