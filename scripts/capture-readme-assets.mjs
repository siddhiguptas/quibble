#!/usr/bin/env node
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const ROOT_DIR = path.resolve(import.meta.dirname, "..");
const ASSETS_DIR = path.join(ROOT_DIR, "docs", "assets");
const TEMPLATE_PATH = path.join(import.meta.dirname, "frame-template.html");

const BASE_URL =
  process.argv.find((arg) => arg.startsWith("--url="))?.slice(6) ??
  process.env.QUIBBLE_URL ??
  "https://quibble-core-b632a.sprites.app";

const KEEP_RAW = process.argv.includes("--keep-raw");

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const cacheRoots = [
    path.join(os.homedir(), "Library", "Caches", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
  ];
  for (const cacheRoot of cacheRoots) {
    if (!fs.existsSync(cacheRoot)) continue;
    const dirs = fs
      .readdirSync(cacheRoot)
      .filter((d) => d.startsWith("chromium-") || d.startsWith("chromium_headless_shell-"))
      .sort()
      .reverse();
    for (const dir of dirs) {
      const macPath = path.join(
        cacheRoot,
        dir,
        "chrome-mac-arm64",
        "Google Chrome for Testing.app",
        "Contents",
        "MacOS",
        "Google Chrome for Testing",
      );
      const linuxPath = path.join(cacheRoot, dir, "chrome-linux", "chrome");
      if (fs.existsSync(macPath)) return macPath;
      if (fs.existsSync(linuxPath)) return linuxPath;
    }
  }

  throw new Error(
    "No Chrome/Chromium executable found. Set CHROME_PATH or install Playwright Chromium.",
  );
}

async function resolveDemoRunIds(baseUrl) {
  const listRes = await fetch(`${baseUrl}/api/runs`);
  if (!listRes.ok) {
    throw new Error(`Failed to fetch ${baseUrl}/api/runs: HTTP ${listRes.status}`);
  }
  const listJson = await listRes.json();
  const runs = Array.isArray(listJson.runs) ? listJson.runs : [];

  let completedRunId = null;
  let hostageRunId = null;

  for (const item of runs) {
    if (!completedRunId && item.phase === "completed" && item.hostageStatus === "none") {
      const detailRes = await fetch(`${baseUrl}/api/runs/${item.runId}`);
      if (detailRes.ok) {
        const detail = await detailRes.json();
        const verifiedCount = (detail.hops ?? []).filter(
          (h) => h.status === "verified" || h.status === "rerouted",
        ).length;
        if (verifiedCount >= 8 && (detail.turns ?? []).length >= 5) {
          completedRunId = item.runId;
        }
      }
    }

    if (!hostageRunId && item.phase === "hostage_locked") {
      if (item.hostageStatus === "locked") {
        hostageRunId = item.runId;
      }
    }

    if (completedRunId && hostageRunId) break;
  }

  if (!hostageRunId) {
    const anyLocked = runs.find((item) => item.phase === "hostage_locked");
    if (anyLocked) hostageRunId = anyLocked.runId;
  }

  if (!completedRunId) {
    for (const item of runs) {
      if (item.phase === "completed") {
        const detailRes = await fetch(`${baseUrl}/api/runs/${item.runId}`);
        if (detailRes.ok) {
          const detail = await detailRes.json();
          if ((detail.hops ?? []).length >= 8) {
            completedRunId = item.runId;
            break;
          }
        }
      }
    }
  }

  return { completedRunId, hostageRunId };
}

async function frameScreenshot(page, { rawPath, outPath, address, tag, caption }) {
  const rawBuffer = await fsp.readFile(rawPath);
  const dataUri = `data:image/png;base64,${rawBuffer.toString("base64")}`;
  const templateHtml = await fsp.readFile(TEMPLATE_PATH, "utf8");

  await page.setViewportSize({ width: 1600, height: 1200 });
  await page.setContent(templateHtml, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ({ dataUri: src, address: addr, tag: badge, caption: cap }) => {
      document.getElementById("shot-img").src = src;
      document.getElementById("address-pill").textContent = addr;
      document.getElementById("chrome-tag").textContent = badge;
      document.getElementById("caption-bar").textContent = cap;
    },
    { dataUri, address, tag, caption },
  );

  await page.waitForFunction(() => {
    const img = document.getElementById("shot-img");
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
  await page.waitForTimeout(150);

  const stageLocator = page.locator("main.stage");
  await stageLocator.screenshot({ path: outPath });
}

async function main() {
  await fsp.mkdir(ASSETS_DIR, { recursive: true });

  const executablePath = findChromeExecutable();
  console.log(`[quibble] Using Chromium: ${executablePath}`);
  console.log(`[quibble] Target app URL: ${BASE_URL}`);

  const { completedRunId, hostageRunId } = await resolveDemoRunIds(BASE_URL);
  console.log(`[quibble] Selected completed run: ${completedRunId}`);
  console.log(`[quibble] Selected hostage run:   ${hostageRunId}`);

  if (!completedRunId || !hostageRunId) {
    throw new Error(
      `Need both a completed 8-hop run and a hostage_locked run at ${BASE_URL}`,
    );
  }

  const rawPaths = {
    landing: path.join(ASSETS_DIR, "raw-landing.png"),
    committee: path.join(ASSETS_DIR, "raw-committee-stage.png"),
    chain: path.join(ASSETS_DIR, "raw-connector-chain.png"),
    hostage: path.join(ASSETS_DIR, "raw-hostage-lock.png"),
  };

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    await context.addInitScript(() => {
      window.localStorage.setItem("quibble-theme", "light");
    });

    const page = await context.newPage();

    // 1. Landing Page Hero + Interactive Demo
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    await page.screenshot({ path: rawPaths.landing, fullPage: false });
    console.log("[quibble] Captured raw-landing.png");

    // 2. Committee Stage (5-Mascot SVG Ring + Pastel Mascot Debate Feed at Act I)
    await page.goto(`${BASE_URL}/app?run=${encodeURIComponent(completedRunId)}`, {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => document.fonts.ready);
    const committeeRingBtn = page.getByRole("button", { name: /Committee Ring/i });
    await committeeRingBtn.waitFor({ state: "visible", timeout: 15000 });
    await page.locator('section[aria-label="Act I committee deliberation"]').waitFor({
      state: "visible",
      timeout: 15000,
    });
    // Close Inspector drawer so committee speech cards have clean wide framing
    const inspectorOpenInCommittee = await page
      .getByRole("button", { name: /Chaos & Hops/i })
      .isVisible()
      .catch(() => false);
    if (inspectorOpenInCommittee) {
      await page
        .getByRole("button", { name: /Toggle live inspector drawer/i })
        .click();
    }
    await committeeRingBtn.click();
    await page.evaluate(() => {
      const actI = document.querySelector(
        'section[aria-label="Act I committee deliberation"]',
      );
      const scroller = actI?.closest(".overflow-y-auto");
      if (scroller) {
        scroller.scrollTop = 0;
      }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: rawPaths.committee, fullPage: false });
    console.log("[quibble] Captured raw-committee-stage.png");

    // 3. Act IV 8-Hop Relay (GitHub Issue/Gist, Slack #quibble-committee preview + Sabotage Inspector)
    const conduitBtn = page.getByRole("button", { name: /8-Hop Conduit/i });
    await conduitBtn.click();

    const inspectorBtn = page.getByRole("button", {
      name: /Toggle live inspector drawer/i,
    });
    const chaosTab = page.getByRole("button", { name: /Chaos & Hops/i });
    const drawerVisible = await chaosTab.isVisible().catch(() => false);
    if (!drawerVisible) {
      await inspectorBtn.click();
    }
    if (await chaosTab.isVisible().catch(() => false)) {
      await chaosTab.click();
    }

    await page.locator('section[aria-label="Act IV live 8-app relay"]').waitFor({
      state: "visible",
      timeout: 15000,
    });
    await page.evaluate(() => {
      const actIv = document.querySelector(
        'section[aria-label="Act IV live 8-app relay"]',
      );
      const slackEl = Array.from(actIv?.querySelectorAll("div, p, span") ?? []).find(
        (node) => node.textContent?.includes("#quibble-committee"),
      );
      if (slackEl) {
        slackEl.scrollIntoView({ behavior: "instant", block: "center" });
      } else if (actIv) {
        actIv.scrollIntoView({ behavior: "instant", block: "start" });
      }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: rawPaths.chain, fullPage: false });
    console.log("[quibble] Captured raw-connector-chain.png");

    // 4. Hostage Mode Vault + Fly Checkpoint + Sincerity Tribunal
    await page.goto(`${BASE_URL}/app?run=${encodeURIComponent(hostageRunId)}`, {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => document.fonts.ready);
    const chaosTabInHostage = await page
      .getByRole("button", { name: /Chaos & Hops/i })
      .isVisible()
      .catch(() => false);
    if (chaosTabInHostage) {
      await page
        .getByRole("button", { name: /Toggle live inspector drawer/i })
        .click();
    }
    const hostageSection = page.locator(
      'section[aria-label="Committee hostage lock tribunal"]',
    );
    await hostageSection.waitFor({ state: "visible", timeout: 15000 });
    await page.evaluate(() => {
      const el = document.querySelector(
        'section[aria-label="Committee hostage lock tribunal"]',
      );
      if (el) {
        el.scrollIntoView({ behavior: "instant", block: "start" });
      }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: rawPaths.hostage, fullPage: false });
    console.log("[quibble] Captured raw-hostage-lock.png");

    // Frame all 4 raw captures cleanly with scripts/frame-template.html
    const framePage = await browser.newPage({
      viewport: { width: 1600, height: 1200 },
      deviceScaleFactor: 2,
    });

    const frames = [
      {
        rawPath: rawPaths.landing,
        outPath: path.join(ASSETS_DIR, "shot-landing.png"),
        address: `${BASE_URL}/`,
        tag: "Landing · Interactive Preview",
        caption: "Editorial hero + interactive deliberation preview running live on Fly.io Sprites",
      },
      {
        rawPath: rawPaths.committee,
        outPath: path.join(ASSETS_DIR, "shot-committee.png"),
        address: `${BASE_URL}/app?run=${completedRunId}`,
        tag: "Act I · Committee Ring",
        caption: "Animated SVG Committee Ring + 5 cursor-tracking pastel Sprite personas",
      },
      {
        rawPath: rawPaths.chain,
        outPath: path.join(ASSETS_DIR, "shot-chain.png"),
        address: `${BASE_URL}/app?run=${completedRunId}`,
        tag: "Act IV · 8-App Relay + Chaos",
        caption: "Verified Pinecone, GitHub Issue/Gist, Slack #quibble-committee preview & live Sabotage toggles",
      },
      {
        rawPath: rawPaths.hostage,
        outPath: path.join(ASSETS_DIR, "shot-hostage.png"),
        address: `${BASE_URL}/app?run=${hostageRunId}`,
        tag: "Hostage Vault · AES-256-GCM",
        caption: "Encrypted .locked verdict, Fly Checkpoint ID & Sincerity Tribunal apology box",
      },
    ];

    for (const frame of frames) {
      await frameScreenshot(framePage, frame);
      console.log(`[quibble] Framed ${path.relative(ROOT_DIR, frame.outPath)}`);
    }
  } finally {
    await browser.close();
    if (!KEEP_RAW) {
      for (const rawFile of Object.values(rawPaths)) {
        await fsp.rm(rawFile, { force: true });
      }
      console.log("[quibble] Cleaned temporary raw-*.png files");
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
