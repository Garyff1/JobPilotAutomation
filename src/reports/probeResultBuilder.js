function baseProbeResult(overrides = {}) {
  return {
    type: "platform_probe_result",
    platform: "",
    url: "",
    finalUrl: "",
    pageAccessible: false,
    navigationAttempts: [],
    pageReadiness: null,
    loginDetected: false,
    captchaDetected: false,
    riskDetected: false,
    riskFlags: [],
    warnings: [],
    screenshotPath: "",
    probeStatus: "unknown",
    probeMessage: "",
    executionTrace: [],
    reportTime: new Date().toISOString(),
    ...overrides
  };
}

function withProbeTrace(result, state) {
  return {
    ...result,
    executionTrace: state?.getTrace ? state.getTrace() : (result.executionTrace || []),
    reportTime: result.reportTime || new Date().toISOString()
  };
}

module.exports = { baseProbeResult, withProbeTrace };
