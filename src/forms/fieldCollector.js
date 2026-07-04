async function collectFieldsFromFrame(frame) {
  return frame.evaluate(() => {
    const SELECTOR = "input, select, textarea";
    const elements = Array.from(document.querySelectorAll(SELECTOR));

    function escapeSelector(value) {
      return String(value || "").replace(/["\\]/g, "\\$&");
    }

    function buildSelector(el) {
      if (el.id) return `#${escapeSelector(el.id)}`;
      const tag = el.tagName.toLowerCase();
      if (el.name) return `${tag}[name="${escapeSelector(el.name)}"]`;
      const parent = el.parentElement;
      if (!parent) return tag;
      const siblings = Array.from(parent.querySelectorAll(tag));
      const index = siblings.indexOf(el);
      return `${tag}:nth-of-type(${index + 1})`;
    }

    function labelTextFor(el) {
      if (el.id) {
        const label = document.querySelector(`label[for="${escapeSelector(el.id)}"]`);
        if (label) return (label.innerText || "").trim();
      }
      if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
      let node = el.parentElement;
      while (node) {
        if (node.tagName === "LABEL") return (node.innerText || "").trim();
        node = node.parentElement;
      }
      let prev = el.previousElementSibling;
      while (prev) {
        if (prev.tagName === "LABEL") return (prev.innerText || "").trim();
        prev = prev.previousElementSibling;
      }
      return "";
    }

    return elements
      .filter((el) => {
        const type = (el.type || el.tagName).toLowerCase();
        return !["hidden", "submit", "button", "reset", "image"].includes(type);
      })
      .map((el) => ({
        tagName: el.tagName.toLowerCase(),
        type: el.type || el.tagName.toLowerCase(),
        name: el.name || "",
        id: el.id || "",
        ariaLabel: el.getAttribute("aria-label") || "",
        placeholder: el.placeholder || "",
        labelText: labelTextFor(el),
        visibleText: "",
        selector: buildSelector(el),
        options: el.tagName === "SELECT"
          ? Array.from(el.options).map((option) => ({ value: option.value, text: option.text || option.innerText || "" }))
          : [],
        source: "main"
      }));
  });
}

async function collectFields(page) {
  const fields = [];

  const mainFields = await collectFieldsFromFrame(page.mainFrame ? page.mainFrame() : page).catch(() => []);
  fields.push(...mainFields);

  let iframeCount = 0;
  let accessibleFrameCount = 0;
  let inaccessibleFrameCount = 0;

  const frames = typeof page.frames === "function" ? page.frames() : [];
  const childFrames = frames.slice(1);
  iframeCount = childFrames.length;

  for (const frame of childFrames) {
    try {
      const frameFields = await collectFieldsFromFrame(frame);
      fields.push(...frameFields.map((field) => ({ ...field, source: "iframe" })));
      accessibleFrameCount += 1;
    } catch {
      inaccessibleFrameCount += 1;
    }
  }

  let shadowHostCount = 0;
  try {
    shadowHostCount = await page.locator("*").evaluateAll((els) => els.filter((el) => el.shadowRoot).length);
  } catch {
    shadowHostCount = 0;
  }

  return {
    fields,
    iframeCount,
    accessibleFrameCount,
    inaccessibleFrameCount,
    shadowHostCount
  };
}

module.exports = {
  collectFields,
  collectFieldsFromFrame
};
