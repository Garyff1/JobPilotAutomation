const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..", "..");
const REPORTS_DIR = path.join(ROOT_DIR, "reports");
const SCREENSHOTS_DIR = path.join(ROOT_DIR, "reports", "screenshots");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJsonFile(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function fileExists(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").replace(/\.(\d+)Z$/, "-$1Z");
}

function saveResultReport(report, prefix = "result") {
  ensureDir(REPORTS_DIR);
  const fileName = `${prefix}_${timestamp()}.json`;
  const filePath = path.join(REPORTS_DIR, fileName);
  writeJsonFile(filePath, report);
  return filePath;
}

function printReport(report, reportPath = "") {
  console.log("\n===== 执行报告 =====");
  if (reportPath) console.log(`报告已保存：${reportPath}`);
  if (report.type) console.log(`类型：${report.type}`);
  if (report.platform) console.log(`平台：${report.platform}`);
  if (report.url) console.log(`URL：${report.url}`);
  if (report.finalUrl) console.log(`最终 URL：${report.finalUrl}`);
  console.log(`页面可访问：${report.pageAccessible ? "是" : "否"}`);
  console.log(`已停止：${report.stopped ? "是" : "否"}`);
  if (report.stopReason) console.log(`停止原因：${report.stopReason}`);
  if (report.errorType) console.log(`错误类型：${report.errorType}`);
  if (report.fieldsFilled?.length) console.log(`已填写字段：${report.fieldsFilled.join(", ")}`);
  if (report.fieldsSkipped?.length) console.log(`跳过字段：${report.fieldsSkipped.length} 项`);
  if (report.unknownFields?.length) console.log(`未知字段：${report.unknownFields.length} 项`);
  if (report.riskFlags?.length) console.log(`风险标志：${report.riskFlags.join(", ")}`);
  if (report.manualInterventionRequired !== undefined) {
    console.log(`需要手动接管：${report.manualInterventionRequired ? "是" : "否"}`);
  }
  if (report.screenshotPath) console.log(`截图：${report.screenshotPath}`);
  console.log("===================\n");
}

module.exports = {
  ROOT_DIR,
  REPORTS_DIR,
  SCREENSHOTS_DIR,
  ensureDir,
  readJsonFile,
  writeJsonFile,
  fileExists,
  saveResultReport,
  printReport
};
