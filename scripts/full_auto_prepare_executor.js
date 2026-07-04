const { readJsonFile, saveResultReport, printReport } = require("../src/utils/fsUtils");
const { runFullAutoPrepare } = require("../src/fullAutoPrepareRunner");
const { baseResult } = require("../src/reports/resultBuilder");
const { ERROR_TYPES } = require("../src/errors/errorTypes");

function parseArgs(argv) {
  const inputIndex = argv.findIndex((arg) => arg === "--input");
  return {
    help: argv.includes("--help") || argv.includes("-h"),
    input: inputIndex >= 0 ? argv[inputIndex + 1] : "",
    keepOpen: argv.includes("--keep-open"),
    storageState: (() => {
      const idx = argv.findIndex((arg) => arg === "--storage-state");
      return idx >= 0 ? argv[idx + 1] : "";
    })(),
    noRateLimit: argv.includes("--no-rate-limit")
  };
}

function printUsage() {
  console.log(`
JobPilot full-auto dryRun executor

Usage:
  node scripts/full_auto_prepare_executor.js --input config/instruction.json
  npm run full-auto:dryrun -- --input config/instruction.json
  npm run full-auto:dryrun -- --input config/instruction.json --keep-open
  npm run full-auto:dryrun -- --input config/instruction.json --storage-state state.json

Options:
  --input <path>          指令包 JSON 文件路径（必填）
  --keep-open             dryRun 结束后保持浏览器打开
  --storage-state <path>  Playwright storageState 文件路径
  --no-rate-limit         跳过请求间隔等待

Safety:
  dryRun only. No form submission, no login automation, no captcha bypass.
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.input) {
    printUsage();
    process.exitCode = args.input ? 0 : 1;
    return;
  }

  let instruction;
  try {
    instruction = readJsonFile(args.input);
  } catch (error) {
    const report = baseResult({}, {
      stopped: true,
      stopReason: `Failed to read instruction JSON: ${error.message}`,
      errorType: ERROR_TYPES.INVALID_INSTRUCTION
    });
    const reportPath = saveResultReport(report, "full_auto_prepare_result");
    printReport(report, reportPath);
    process.exitCode = 1;
    return;
  }

  const report = await runFullAutoPrepare({
    instruction,
    keepOpen: args.keepOpen,
    storageStatePath: args.storageState,
    noRateLimit: args.noRateLimit
  });
  const reportPath = saveResultReport(report, "full_auto_prepare_result");
  printReport(report, reportPath);
  if (report.screenshotPath) console.log(`截图已保存：${report.screenshotPath}`);
  if (report.stopped) process.exitCode = 1;
}

main();
