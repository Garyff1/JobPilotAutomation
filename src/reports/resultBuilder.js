function baseResult(instruction = {}, overrides = {}) {
  return {
    type: "full_auto_executor_result",
    platform: instruction?.platform || "",
    action: instruction?.action || "",
    dryRun: instruction?.dryRun !== false,
    userConfirmed: instruction?.userConfirmed === true,
    job: instruction?.job || {},
    finalUrl: "",
    pageAccessible: false,
    storageStateUsed: false,
    configuredAutomationLevel: "",
    platformAccepted: false,
    platformRejectReason: "",
    applyClicked: false,
    applyButtonText: "",
    applyWaitResult: null,
    formDetected: false,
    fieldsFilled: [],
    fieldsSkipped: [],
    unknownFields: [],
    fieldClassificationSummary: {
      allowedCount: 0,
      blockedCount: 0,
      unknownCount: 0,
      duplicateCount: 0,
      safeOptionalCount: 0
    },
    testValueUsed: false,
    captchaDetected: false,
    loginDetected: false,
    riskDetected: false,
    riskFlags: [],
    riskSignalDetails: [],
    ignoredRiskSignals: [],
    beforeApplySecurityCheck: null,
    afterApplySecurityCheck: null,
    iframeCount: 0,
    accessibleFrameCount: 0,
    inaccessibleFrameCount: 0,
    shadowHostCount: 0,
    navigationAttempts: [],
    pageReadiness: null,
    warnings: [],
    screenshotPath: "",
    stopped: false,
    stopReason: "",
    errorType: "",
    executionTrace: [],
    reportTime: new Date().toISOString(),
    ...overrides
  };
}

function withTrace(result, state) {
  return {
    ...result,
    executionTrace: state?.getTrace ? state.getTrace() : (result.executionTrace || []),
    reportTime: result.reportTime || new Date().toISOString()
  };
}

module.exports = { baseResult, withTrace };
