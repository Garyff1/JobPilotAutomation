const { saveResultReport, printReport } = require("../src/utils/fsUtils");
const { createBrowserSession, openPage, takeScreenshot, closeBrowserSession } = require("../src/browser/browserSession");
const { getPlatformConfig, listPlatforms } = require("../src/config/platformConfig");
const { inferPlatformFromUrl } = require("../src/config/platformInference");
const { detectCaptcha } = require("../src/detectors/captchaDetector");
const { detectLogin } = require("../src/detectors/loginDetector");
const { detectRisk } = require("../src/detectors/riskDetector");
const { applyRateLimit } = require("../src/utils/rateLimiter");
const { ERROR_TYPES, classifyError } = require("../src/errors/errorTypes");
const { ExecutorState, STAGES } = require("../src/state/executorState");
const { baseProbeResult, withProbeTrace } = require("../src/reports/probeResultBuilder");

function parseArgs(argv) {
  const urlIndex = argv.findIndex((arg) => arg === "--url");
  const platformIndex = argv.findIndex((arg) => arg === "--platform");
  return {
    help: argv.includes("--help") || argv.includes("-h"),
    url: urlIndex >= 0 ? argv[urlIndex + 1] : "",
    platform: platformIndex >= 0 ? argv[platformIndex + 1] : "",
    noRateLimit: argv.includes("--no-rate-limit")
  };
}

function printUsage() {
  console.log(`
JobPilot platform availability probe

Usage:
  node scripts/platform_probe.js
  npm run platform:probe
  npm run platform:probe -- --url "https://..." --platform "公司官网"

Options:
  --url <url>         只探测指定 URL（不指定则批量探测预置平台示例 URL）
  --platform <name>   指定平台名
  --no-rate-limit     跳过请求间隔等待
`);
}

const PROBE_SAMPLES = {
  "智联招聘": "https://www.zhaopin.com/",
  "BOSS直聘": "https://www.zhipin.com/",
  "猎聘": "https://www.liepin.com/",
  "前程无忧": "https://www.51job.com/"
};

async function probeSingleUrl({ url, platform, noRateLimit = false }) {
  const state = new ExecutorState();
  const inferredPlatform = platform || inferPlatformFromUrl(url);
  const platformConfig = getPlatformConfig(inferredPlatform);
  let session;
  let currentStage = STAGES.INIT;
  let report = baseProbeResult({ platform: inferredPlatform, url });

  try {
    await applyRateLimit({ action: "platform_probe", noRateLimit, state });

    state.start(STAGES.LAUNCH_BROWSER);
    currentStage = STAGES.LAUNCH_BROWSER;
    session = await createBrowserSession({ headless: true });
    state.done("Browser launched.");

    state.start(STAGES.NAVIGATE, url);
    currentStage = STAGES.NAVIGATE;
    const navigation = await openPage(session.page, url);
    report = {
      ...report,
      finalUrl: session.page.url(),
      pageAccessible: true,
      navigationAttempts: navigation?.navigationAttempts || [],
      pageReadiness: navigation?.pageReadiness || null
    };
    state.done("Page loaded.");

    state.start(STAGES.DETECT_SECURITY);
    currentStage = STAGES.DETECT_SECURITY;
    const title = await session.page.title().catch(() => "");
    const bodyText = await session.page.locator("body").innerText({ timeout: 5000 }).catch(() => "");
    const [captcha, login] = await Promise.all([
      detectCaptcha({ page: session.page, title, bodyText, platformConfig }),
      detectLogin({ page: session.page, url: report.finalUrl, bodyText, platformConfig })
    ]);
    const risk = detectRisk({ title, bodyText, platformConfig });

    report = {
      ...report,
      captchaDetected: Boolean(captcha.detected && captcha.confidence !== "low"),
      loginDetected: Boolean(login.detected && login.confidence === "high"),
      riskDetected: Boolean(risk.detected && risk.confidence === "high"),
      riskFlags: risk.riskFlags || [],
      warnings: [...(captcha.warnings || []), ...(risk.warnings || [])]
    };

    if (report.captchaDetected || report.loginDetected) {
      report.probeStatus = "warning";
      report.probeMessage = "页面可访问，但检测到登录或验证码（属正常，半自动流程可接管）。";
    } else if (report.riskDetected) {
      report.probeStatus = "warning";
      report.probeMessage = "页面可访问，但检测到风险信号。";
    } else {
      report.probeStatus = "ok";
      report.probeMessage = "页面可访问，无阻断性安全信号。";
    }
    state.done(report.probeMessage);

    state.start(STAGES.SCREENSHOT);
    report.screenshotPath = await takeScreenshot(session.page, "platform_probe");
    state.done("Screenshot captured.");
  } catch (error) {
    const classified = classifyError(error, currentStage);
    state.fail(classified.message);
    state.start(STAGES.FAILED, classified.message);
    state.done(classified.message);
    report = {
      ...report,
      probeStatus: "error",
      probeMessage: classified.message,
      errorType: classified.errorType,
      stopped: true,
      stopReason: classified.message
    };
    if (session?.page) {
      report.screenshotPath = await takeScreenshot(session.page, "platform_probe_error");
    }
  } finally {
    await closeBrowserSession(session, false);
  }

  return withProbeTrace(report, state);
}

async function runPlatformProbe({ url, platform, noRateLimit = false }) {
  if (url) {
    return [await probeSingleUrl({ url, platform, noRateLimit })];
  }

  const results = [];
  for (const platformName of listPlatforms()) {
    const sampleUrl = PROBE_SAMPLES[platformName];
    if (!sampleUrl) continue;
    results.push(await probeSingleUrl({ url: sampleUrl, platform: platformName, noRateLimit }));
  }
  return results;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const results = await runPlatformProbe({
    url: args.url,
    platform: args.platform,
    noRateLimit: args.noRateLimit
  });

  const summary = {
    type: "platform_probe_summary",
    total: results.length,
    ok: results.filter((r) => r.probeStatus === "ok").length,
    warning: results.filter((r) => r.probeStatus === "warning").length,
    error: results.filter((r) => r.probeStatus === "error").length,
    results,
    reportTime: new Date().toISOString()
  };
  const reportPath = saveResultReport(summary, "platform_probe_result");
  printReport(summary, reportPath);
  results.forEach((r) => {
    console.log(`[${r.probeStatus}] ${r.platform} - ${r.url} - ${r.probeMessage}`);
  });
  if (results.some((r) => r.probeStatus === "error")) process.exitCode = 1;
}

module.exports = { runPlatformProbe, probeSingleUrl };

main();
