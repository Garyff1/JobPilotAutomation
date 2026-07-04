const APPLY_BUTTON_PATTERNS = [
  /apply\s*now/i,
  /\beasy\s*apply\b/i,
  /\bapply\b/i,
  /立即申请/,
  /申请职位/,
  /我要申请/,
  /投递简历/,
  /投递/,
  /submit\s+application/i
];

async function safeInnerText(locator) {
  try {
    return await locator.innerText({ timeout: 1000 });
  } catch {
    return "";
  }
}

async function findApplyButton(page) {
  const candidates = [
    "button",
    "a",
    "input[type='button']",
    "input[type='submit']"
  ];
  for (const selector of candidates) {
    let count = 0;
    try {
      count = await page.locator(selector).count();
    } catch {
      count = 0;
    }
    for (let i = 0; i < count; i += 1) {
      const item = page.locator(selector).nth(i);
      const text = await safeInnerText(item);
      if (text && APPLY_BUTTON_PATTERNS.some((re) => re.test(text))) {
        return { locator: item, text };
      }
    }
  }
  return { locator: null, text: "" };
}

async function waitForApplyForm(page) {
  try {
    await page.waitForSelector("form", { timeout: 5000 });
    return { ready: true, waitedMs: 5000 };
  } catch {
    return { ready: false, waitedMs: 5000 };
  }
}

async function safeClickApply(page) {
  const { locator, text } = await findApplyButton(page);
  if (!locator) {
    return { clicked: false, buttonText: "", reason: "apply_button_not_found", applyWaitResult: null };
  }
  try {
    await locator.click({ timeout: 3000 });
  } catch (error) {
    return { clicked: false, buttonText: text, reason: `click_failed:${error?.message || "unknown"}`, applyWaitResult: null };
  }
  const applyWaitResult = await waitForApplyForm(page);
  return { clicked: true, buttonText: text, reason: "", applyWaitResult };
}

module.exports = {
  safeClickApply,
  findApplyButton,
  waitForApplyForm,
  APPLY_BUTTON_PATTERNS
};
