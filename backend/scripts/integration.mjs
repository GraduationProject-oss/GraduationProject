import { spawnSync } from "node:child_process";
const url = new URL(process.env.TEST_DATABASE_URL || "postgresql://localhost/disabled");
if (!["localhost","127.0.0.1","[::1]"].includes(url.hostname) ||
    !["postgresql:","postgres:"].includes(url.protocol) || !/^\/pf_test_[a-z0-9_]+$/.test(url.pathname) || url.search) {
  throw Error("Set TEST_DATABASE_URL to a disposable local pf_test_* database without URL parameters.");
}
const env = {
  ...process.env, DATABASE_URL:url.href, DIRECT_URL:url.href, NODE_ENV:"test",
  JWT_ACCESS_SECRET:"local-test-access", JWT_REFRESH_SECRET:"local-test-refresh",
  SMTP_HOST:"", FCM_SERVICE_ACCOUNT_PATH:"", AI_SERVICE_TOKEN:"", AI_SERVICE_URL:"http://127.0.0.1:39229",
  CLOUDINARY_API_KEY:"", CLOUDINARY_CLOUD_NAME:"", CLOUDINARY_API_SECRET:"",
  RUN_ACCOUNT_INTEGRATION:"1", RUN_REQUEST_INTEGRATION:"1",
};
for (const args of [["run","db:deploy"],["run","db:seed"],["test","--","--no-file-parallelism","--testTimeout=30000"]]) {
  const result=spawnSync(process.execPath,[process.env.npm_execpath,...args],{env,stdio:"inherit"});
  if(result.status!==0) process.exit(result.status ?? 1);
}
