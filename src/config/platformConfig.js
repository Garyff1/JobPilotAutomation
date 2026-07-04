const fs = require("fs");
const path = require("path");

const PLATFORMS_PATH = path.resolve(__dirname, "..", "..", "config", "platforms.json");

const DEFAULT_MANUAL_CONFIG = {
  level: "manual",
  allowedFields: [],
  blockedFields: ["身份证号", "身份证照片", "银行卡", "详细家庭住址", "紧急联系人"],
  loginKeywords: [],
  captchaKeywords: [],
  riskKeywords: []
};

let cachedConfig = null;

function loadPlatformsConfig() {
  if (cachedConfig) return cachedConfig;
  try {
    const raw = fs.readFileSync(PLATFORMS_PATH, "utf8");
    cachedConfig = JSON.parse(raw);
  } catch {
    cachedConfig = { platforms: {}, aliases: {} };
  }
  return cachedConfig;
}

function normalizePlatformName(name) {
  return String(name || "").trim();
}

function resolveAlias(name, aliases) {
  const trimmed = normalizePlatformName(name);
  if (!trimmed) return "";
  if (aliases[trimmed]) return aliases[trimmed];
  // 大小写不敏感匹配别名
  const lowerKey = Object.keys(aliases).find((key) => key.toLowerCase() === trimmed.toLowerCase());
  return lowerKey ? aliases[lowerKey] : "";
}

function getPlatformConfig(name = "") {
  const { platforms = {}, aliases = {} } = loadPlatformsConfig();
  const trimmed = normalizePlatformName(name);
  if (!trimmed) return { ...DEFAULT_MANUAL_CONFIG, platform: "" };

  if (platforms[trimmed]) {
    return { ...platforms[trimmed], platform: trimmed };
  }

  const aliased = resolveAlias(trimmed, aliases);
  if (aliased && platforms[aliased]) {
    return { ...platforms[aliased], platform: aliased };
  }

  // 大小写不敏感匹配平台名
  const lowerKey = Object.keys(platforms).find((key) => key.toLowerCase() === trimmed.toLowerCase());
  if (lowerKey) {
    return { ...platforms[lowerKey], platform: lowerKey };
  }

  return { ...DEFAULT_MANUAL_CONFIG, platform: trimmed };
}

function listPlatforms() {
  const { platforms = {} } = loadPlatformsConfig();
  return Object.keys(platforms);
}

function reloadPlatformsConfig() {
  cachedConfig = null;
  return loadPlatformsConfig();
}

module.exports = {
  PLATFORMS_PATH,
  getPlatformConfig,
  listPlatforms,
  reloadPlatformsConfig
};
