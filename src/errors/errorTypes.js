const ERROR_TYPES = {
  INVALID_INSTRUCTION: "INVALID_INSTRUCTION",
  CAPTCHA_DETECTED: "CAPTCHA_DETECTED",
  LOGIN_REQUIRED: "LOGIN_REQUIRED",
  SECURITY_BLOCKED: "SECURITY_BLOCKED",
  NAVIGATION_FAILED: "NAVIGATION_FAILED",
  BROWSER_LAUNCH_FAILED: "BROWSER_LAUNCH_FAILED",
  FIELD_COLLECTION_FAILED: "FIELD_COLLECTION_FAILED",
  FILL_FAILED: "FILL_FAILED",
  RATE_LIMITED: "RATE_LIMITED",
  UNKNOWN: "UNKNOWN"
};

function classifyError(error, currentStage = "") {
  const message = error?.message || String(error || "Unknown error");
  let errorType = ERROR_TYPES.UNKNOWN;
  const lower = String(message).toLowerCase();

  if (/must be |is required|not allowed|not accepted|invalid|should use/.test(lower)) {
    errorType = ERROR_TYPES.INVALID_INSTRUCTION;
  } else if (/captcha|verification|security check|slider/i.test(message)) {
    errorType = ERROR_TYPES.CAPTCHA_DETECTED;
  } else if (/login|signin|sign in|sign-in/i.test(message)) {
    errorType = ERROR_TYPES.LOGIN_REQUIRED;
  } else if (/net::err|navigation|target closed|timeout.*exceeded/i.test(message)) {
    errorType = ERROR_TYPES.NAVIGATION_FAILED;
  } else if (/browser|launch|playwright|chromium/i.test(message)) {
    errorType = ERROR_TYPES.BROWSER_LAUNCH_FAILED;
  } else if (currentStage === STAGE_TO_ERROR_TYPE_NAVIGATE) {
    errorType = ERROR_TYPES.NAVIGATION_FAILED;
  } else if (currentStage === STAGE_TO_ERROR_TYPE_LAUNCH) {
    errorType = ERROR_TYPES.BROWSER_LAUNCH_FAILED;
  } else if (currentStage === STAGE_TO_ERROR_TYPE_COLLECT) {
    errorType = ERROR_TYPES.FIELD_COLLECTION_FAILED;
  } else if (currentStage === STAGE_TO_ERROR_TYPE_FILL) {
    errorType = ERROR_TYPES.FILL_FAILED;
  }

  return { message, errorType };
}

const STAGE_TO_ERROR_TYPE_NAVIGATE = "NAVIGATE";
const STAGE_TO_ERROR_TYPE_LAUNCH = "LAUNCH_BROWSER";
const STAGE_TO_ERROR_TYPE_COLLECT = "COLLECT_FIELDS";
const STAGE_TO_ERROR_TYPE_FILL = "FILL_FIELDS";

module.exports = { ERROR_TYPES, classifyError };
