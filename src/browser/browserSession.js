const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { ROOT_DIR, SCREENSHOTS_DIR, ensureDir } = require("../utils/fsUtils");

const DEFAULT_TIMEOUTS = [30000, 45000, 60000];
const DEFAULT_BACKOFFS = [1000, 2000, 4000];
const DEFAULT_READINESS = { timeoutMs: 5000, intervalMs: 250 };

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").replace(/\.(\d+)Z$/, "-$1Z");
}

async function waitForReadiness(page, { timeoutMs = 5000, intervalMs = 250 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    try {
      last = await page.evaluate(() => ({
        readyState: document.readyState,
        bodyTextLength: (document.body && document.body.innerText ? document.body.innerText.length : 0),
        formLikeCount: document.querySelectorAll("form").length,
        ready: document.readyState === "complete" && ((document.body && document.body.innerText ? document.body.innerText.length : 0) > 0)
      }));
      if (last && last.ready) return last;
    } catch {
      // ignore evaluate failures
    }
    if (typeof page.waitForTimeout === "function") {
      await page.waitForTimeout(intervalMs);
    } else {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }
  return last || { ready: false, readyState: "unknown", bodyTextLength: 0, formLikeCount: 0 };
}

async function navigateWithRetry(page, url, options = {}) {
  const timeouts = options.timeouts && options.timeouts.length ? options.timeouts : DEFAULT_TIMEOUTS;
  const backoffs = options.backoffs && options.backoffs.length ? options.backoffs : DEFAULT_BACKOFFS;
  const readiness = { ...DEFAULT_READINESS, ...(options.readiness || {}) };
  const navigationAttempts = [];
  let lastError = null;

  for (let i = 0; i < timeouts.length; i += 1) {
    const timeout = timeouts[i];
    const attempt = { url, timeout, index: i + 1, status: "pending", startedAt: new Date().toISOString() };
    try {
      await page.goto(url, { timeout, waitUntil: "domcontentloaded" });
      attempt.status = "success";
      attempt.endedAt = new Date().toISOString();
      navigationAttempts.push(attempt);
      const pageReadiness = await waitForReadiness(page, readiness);
      return { navigationAttempts, pageReadiness };
    } catch (error) {
      attempt.status = "failed";
      attempt.error = error?.message || String(error);
      attempt.endedAt = new Date().toISOString();
      navigationAttempts.push(attempt);
      lastError = error;
      if (i < timeouts.length - 1) {
        const backoff = backoffs[i] != null ? backoffs[i] : backoffs[backoffs.length - 1];
        if (typeof page.waitForTimeout === "function") {
          await page.waitForTimeout(backoff);
        } else {
          await new Promise((resolve) => setTimeout(resolve, backoff));
        }
      }
    }
  }

  const pageReadiness = await waitForReadiness(page, readiness).catch(() => ({ ready: false }));
  const err = new Error(`Navigation failed after ${timeouts.length} attempt(s): ${lastError?.message || "unknown"}`);
  err.navigationAttempts = navigationAttempts;
  err.pageReadiness = pageReadiness;
  throw err;
}

async function openPage(page, url, options = {}) {
  return navigateWithRetry(page, url, options);
}

async function createBrowserSession({ useStorageState = false, storageStatePath = "", headless = false } = {}) {
  const browser = await chromium.launch({ headless });
  const contextOptions = {};
  if (useStorageState && storageStatePath) {
    contextOptions.storageState = storageStatePath;
  }
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  return {
    browser,
    context,
    page,
    storageStateUsed: Boolean(useStorageState && storageStatePath)
  };
}

async function takeScreenshot(page, prefix = "screenshot") {
  ensureDir(SCREENSHOTS_DIR);
  const fileName = `${prefix}_${timestamp()}.png`;
  const filePath = path.join(SCREENSHOTS_DIR, fileName);
  try {
    await page.screenshot({ path: filePath, fullPage: true });
  } catch {
    // 截图失败不阻断流程
  }
  return filePath;
}

async function closeBrowserSession(session, keepOpen = false) {
  if (!session) return;
  if (keepOpen) return;
  try {
    await session.context?.close();
  } catch {
    // ignore
  }
  try {
    await session.browser?.close();
  } catch {
    // ignore
  }
}

async function waitForManualClose(session) {
  if (!session?.browser) return;
  if (typeof session.browser.on !== "function") return;
  return new Promise((resolve) => {
    session.browser.on("disconnected", () => resolve());
  });
}

module.exports = {
  createBrowserSession,
  openPage,
  navigateWithRetry,
  waitForReadiness,
  takeScreenshot,
  closeBrowserSession,
  waitForManualClose
};
