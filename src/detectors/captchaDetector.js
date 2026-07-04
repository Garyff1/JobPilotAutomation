const { findKeywords } = require("../utils/textUtils");

const CAPTCHA_IFRAME_PATTERNS = ["captcha", "recaptcha", "hcaptcha", "cloudflare", "edgeone", "turnstile"];
const VERIFY_LIKE_WARNING = "verify_like_container_low_confidence";

async function safeCount(page, selector) {
  try {
    return await page.locator(selector).count();
  } catch {
    return 0;
  }
}

async function detectCaptcha({ page, title = "", bodyText = "", platformConfig = {} }) {
  const matchedSignals = [];
  const warnings = [];
  const captchaKeywords = platformConfig.captchaKeywords || [];
  const text = `${title}\n${bodyText}`;

  const textMatches = findKeywords(text, captchaKeywords);
  textMatches.forEach((keyword) => matchedSignals.push(`text:${keyword}`));

  const iframeSelectors = CAPTCHA_IFRAME_PATTERNS.map(
    (pattern) => `iframe[src*="${pattern}" i], iframe[id*="${pattern}" i], iframe[name*="${pattern}" i], iframe[title*="${pattern}" i]`
  );
  const iframeMatches = [];
  for (const pattern of CAPTCHA_IFRAME_PATTERNS) {
    const selector = `iframe[src*="${pattern}" i], iframe[id*="${pattern}" i], iframe[name*="${pattern}" i], iframe[title*="${pattern}" i]`;
    const count = await safeCount(page, selector);
    if (count > 0) iframeMatches.push(`iframe:${pattern}`);
  }
  matchedSignals.push(...iframeMatches);

  const domCaptchaCount = await safeCount(
    page,
    "[class*='captcha' i], [id*='captcha' i], [class*='slider' i], [id*='slider' i]"
  );
  if (domCaptchaCount > 0) matchedSignals.push("dom:captcha_container");

  const verifyCount = await safeCount(page, "[class*='verify' i], [id*='verify' i]");
  const onlyVerifyLike = verifyCount > 0 && domCaptchaCount === 0 && iframeMatches.length === 0;
  if (onlyVerifyLike) {
    warnings.push(VERIFY_LIKE_WARNING);
  }

  const hasStrongSignal = iframeMatches.length > 0 || domCaptchaCount > 0;
  const hasTextSignal = textMatches.length > 0;
  const detected = hasStrongSignal || hasTextSignal || verifyCount > 0;

  let confidence = "low";
  if (hasStrongSignal || hasTextSignal) confidence = "high";

  return {
    detected,
    type: "captcha",
    confidence,
    matchedSignals,
    warnings,
    reason: detected
      ? (hasStrongSignal
        ? "Detected captcha iframe or DOM container."
        : hasTextSignal
          ? "Detected captcha keyword in page text."
          : "Detected verify-like container (low confidence).")
      : ""
  };
}

module.exports = {
  detectCaptcha,
  CAPTCHA_IFRAME_PATTERNS,
  VERIFY_LIKE_WARNING
};
