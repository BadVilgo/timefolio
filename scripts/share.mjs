// Render a public preview with the app logo and fictional timeline. No user data.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  const logo = await readFile("src/logo.svg", "utf8");
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
 *{box-sizing:border-box}body{margin:0;color:#20253a;font:600 24px "Segoe UI",sans-serif;text-align:center;background:radial-gradient(ellipse at 50% 35%,#fff 0%,#f6f5ff 54%,#e6e1ff 100%);height:630px;padding-top:68px}
 header{display:flex;align-items:center;justify-content:center;gap:20px;font-size:86px;font-weight:750;letter-spacing:-4px}svg{width:86px}
 h1{font-size:42px;font-weight:500;letter-spacing:-1.5px;margin:12px auto 54px}
 main{width:970px;height:304px;margin:auto;border-radius:26px;background:repeating-linear-gradient(90deg,transparent 0 96px,#ebeafa 96px 97px),white;border:1px solid #e1dff2;box-shadow:0 12px 50px #41298f16;position:relative;padding-top:40px}
 div{border-radius:13px;border:2px solid;text-align:left;width:460px;margin-bottom:26px;padding:10px 24px;position:relative}
 div:nth-of-type(1){background:#e5dfff;border-color:#9980fa;color:#5336ae;margin-left:62px}
 div:nth-of-type(2){background:#ccf3e8;border-color:#51c9aa;color:#126952;margin-left:248px;width:500px}
 div:nth-of-type(3){background:#ffead0;border-color:#f5ad57;color:#915314;margin-left:442px}
 i{position:absolute;background:#6045dd;top:-12px;border:4px solid white;width:22px;height:22px;border-radius:50%}
 aside{position:absolute;top:0;height:100%;width:3px;background:#6045dd;left:618px}
 span{position:absolute;top:-21px;left:-42px;border-radius:25px;background:#6045dd;padding:5px 20px;color:white;font-size:21px}
 </style><header>${logo}Timefolio</header><h1>Twoje projekty na jednej osi czasu</h1>
 <main><div>Nowa strona<i style="left:260px"></i><i style="left:380px"></i></div><div>Treningi<i style="left:170px"></i><i style="left:270px"></i></div><div>Wakacje<i style="left:90px"></i></div><aside><span>Dziś</span></aside></main>`);
  await page.screenshot({ path: "src/timefolio-share.png" });
} finally {
  await browser.close();
}
