function inferPlatformFromUrl(url = "") {
  const lower = String(url || "").toLowerCase();
  if (!lower) return "";

  if (lower.includes("zhaopin.com")) return "智联招聘";
  if (lower.includes("zhipin.com")) return "BOSS直聘";
  if (lower.includes("liepin.com")) return "猎聘";
  if (lower.includes("51job.com")) return "前程无忧";

  if (/(boards\.)?greenhouse\.io/.test(lower)) return "公司官网";
  if (lower.includes("lever.co")) return "公司官网";
  if (lower.includes("workable.com")) return "公司官网";
  if (lower.includes("ashbyhq.com")) return "公司官网";
  if (lower.includes("smartrecruiters.com")) return "公司官网";

  if (/\/careers|\/jobs|\/apply|jobid=|gh_jid=/.test(lower)) return "公司官网";

  return "公司官网";
}

module.exports = { inferPlatformFromUrl };
