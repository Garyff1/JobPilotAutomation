const STAGES = {
  INIT: "INIT",
  VALIDATE_INSTRUCTION: "VALIDATE_INSTRUCTION",
  VALIDATE_INPUT: "VALIDATE_INPUT",
  RATE_LIMIT_WAIT: "RATE_LIMIT_WAIT",
  LAUNCH_BROWSER: "LAUNCH_BROWSER",
  NAVIGATE: "NAVIGATE",
  DETECT_SECURITY: "DETECT_SECURITY",
  CLICK_APPLY: "CLICK_APPLY",
  COLLECT_FIELDS: "COLLECT_FIELDS",
  CLASSIFY_FIELDS: "CLASSIFY_FIELDS",
  FILL_FIELDS: "FILL_FIELDS",
  READ_VISIBLE_JOB_TEXT: "READ_VISIBLE_JOB_TEXT",
  SCREENSHOT: "SCREENSHOT",
  BUILD_REPORT: "BUILD_REPORT",
  STOPPED: "STOPPED",
  DONE: "DONE",
  FAILED: "FAILED"
};

class ExecutorState {
  constructor() {
    this.trace = [];
    this.currentEntry = null;
  }

  start(stage, detail = "") {
    if (this.currentEntry && !this.currentEntry.endedAt) {
      this.currentEntry.endedAt = new Date().toISOString();
      this.currentEntry.status = "done";
    }
    const entry = {
      stage,
      status: "in_progress",
      message: detail || "",
      startedAt: new Date().toISOString(),
      endedAt: null
    };
    this.trace.push(entry);
    this.currentEntry = entry;
  }

  done(message = "") {
    if (!this.currentEntry) return;
    this.currentEntry.endedAt = new Date().toISOString();
    this.currentEntry.status = "done";
    if (message) this.currentEntry.message = message;
    this.currentEntry = null;
  }

  fail(message = "") {
    if (!this.currentEntry) return;
    this.currentEntry.endedAt = new Date().toISOString();
    this.currentEntry.status = "failed";
    if (message) this.currentEntry.message = message;
    this.currentEntry = null;
  }

  skipped(stage, message = "") {
    this.trace.push({
      stage,
      status: "skipped",
      message,
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString()
    });
  }

  getTrace() {
    return this.trace.map((item) => ({ ...item }));
  }
}

module.exports = { ExecutorState, STAGES };
