const { saveResultReport, printReport } = require("../src/utils/fsUtils");
const { createBrowserSession, openPage, takeScreenshot, closeBrowserSession } = require("../src/browser/browserSession");
const { getPlatformConfig } = require("../src/config/platformConfig");
const { inferPlatformFromUrl } = require("../src/config/platformInference");
const { detectCaptcha } = require("../src/detectors/captchaDetector");
const { detectLogin } = require("../src/detectors/loginDetector");
const { detectRisk } = require("../src/detectors/riskDetector");
const { applyRateLimit } = require("../src/utils/rateLimiter");
const { ERROR_TYPES, classifyError } = require("../src/errors/errorTypes");
const { ExecutorState, STAGES } = require("../src/state/executorState");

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
JobPilot single job page quick safety check

Usage:
  node scripts/job_check.js --url "https://..."
  npm run job:check -- --url "https://..." --platform "公司官网"

Options:
  --url <url>         岗位页面 URL（必填）
  --platform <name>   指定平台名（可选，默认从 URL 推断）
  --no-rate-limit     跳过请求间隔等待
`);
}

async function runJobCheck({ url, platform, noRateLimit = false }) {
  const state = new ExecutorState();
  const inferredPlatform = platform || inferPlatformFromUrl(url);
  const platformConfig = getPlatformConfig(inferredPlatform);
  let session;
  let currentStage = STAGES.INIT;

  const report = {
    type: "job_check_result",
    platform: inferredPlatform,
    url,
    finalUrl: "",
    pageAccessible: false,
    loginDetected: false,
    captchaDetected: false,
    riskDetected: false,
    riskFlags: [],
    warnings: [],
    screenshotPath: "",
    navigationAttempts: [],
    pageReadiness: null,
    stopped: false,
    stopReason: "",
    errorType: "",
    executionTrace: [],
    reportTime: new Date().toISOString()
  };

  try {
    await applyRateLimit({ action: "job_check", noRateLimit, state });

    state.start(STAGES.LAUNCH_BROWSER);
    currentStage = STAGES.LAUNCH_BROWSER;
    session = await createBrowserSession({ headless: false });
    state.done("Browser launched.");

    state.start(STAGES.NAVIGATE, url);
    currentStage = STAGES.NAVIGATE;
    const navigation = await openPage(session.page, url);
    report.finalUrl = session.page.url();
    report.pageAccessible = true;
    report.navigationAttempts = navigation?.navigationAttempts || [];
    report.pageReadiness = navigation?.pageReadiness || null;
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

    report.captchaDetected = Boolean(captcha.detected && captcha.confidence !== "low");
    report.loginDetected = Boolean(login.detected && login.confidence === "high");
    report.riskDetected = Boolean(risk.detected && risk.confidence === "high");
    report.riskFlags = risk.riskFlags || [];
    report.warnings = [
      ...(captcha.warnings || []),
      ...(risk.warnings || [])
    ];

    if (report.captchaDetected || report.loginDetected || report.riskDetected) {
      const reasons = [];
      if (report.loginDetected) reasons.push("登录");
      if (report.captchaDetected) reasons.push("验证码/安全验证");
      if (report.riskDetected) reasons.push("风险信号");
      report.stopped = true;
      report.stopReason = `检测到${reasons.join("、")}，已停止。`;
    }
    state.done(report.stopped ? report.stopReason : "No blocking signal.");

    state.start(STAGES.SCREENSHOT);
    report.screenshotPath = await takeScreenshot(session.page, "job_check");
    state.done("Screenshot captured.");
  } catch (error) {
    const classified = classifyError(error, currentStage);
    state.fail(classified.message);
    state.start(STAGES.FAILED, classified.message);
    state.done(classified.message);
    report.stopped = true;
    report.stopReason = classified.message;
    report.errorType = classified.errorType;
    if (session?.page) {
      report.screenshotPath = await takeScreenshot(session.page, "job_check_error");
    }
  } finally {
    await closeBrowserSession(session, false);
  }

  report.executionTrace = state.getTrace();
  report.reportTime = new Date().toISOString();
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.url) {
    printUsage();
    process.exitCode = args.url ? 0 : 1;
    return;
  }

  const report = await runJobCheck({ url: args.url, platform: args.platform, noRateLimit: args.noRateLimit });
  const reportPath = saveResultReport(report, "job_check_result");
  printReport(report, reportPath);
  if (report.screenshotPath) console.log(`截图已保存：${report.screenshotPath}`);
  if (report.stopped) process.exitCode = 1;
}

module.exports = { runJobCheck };

main();
