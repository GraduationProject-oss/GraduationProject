import "dotenv/config";
import {readFileSync,existsSync} from "node:fs";
import {parseEnv} from "node:util";
const e=process.env;
const web = existsSync("../web/.env.local") ? {...parseEnv(readFileSync("../web/.env.local","utf8")),...e} : e;
const errors=new Set();
if (e.NODE_ENV !== "production") errors.add("NODE_ENV");
function check(ok,key){ if(!ok) errors.add(key); }
function https(value){
  try { const u=new URL(value); return u.protocol==="https:" && !["localhost","127.0.0.1"].includes(u.hostname); }
  catch { return false; }
}
for (const key of ["DIRECT_URL","DATABASE_URL","SMTP_HOST","SMTP_USER","SMTP_PASS","CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET","GOOGLE_CLIENT_ID_ANDROID","GOOGLE_CLIENT_ID_IOS","GOOGLE_CLIENT_ID_WEB"])
  check(e[key]?.trim() && !e[key].includes("<"),key);
check(e.MAIL_FROM && !e.MAIL_FROM.includes(".local"),"MAIL_FROM");
for(const key of ["JWT_ACCESS_SECRET","JWT_REFRESH_SECRET"]) check(e[key]?.length>=32 && e.JWT_ACCESS_SECRET!==e.JWT_REFRESH_SECRET,key);
for(const key of ["WEB_URL","AI_SERVICE_URL"]) check(https(e[key]),key);
check(e.CORS_ORIGINS?.split(",").map(v=>v.trim()).includes(e.WEB_URL) && https(e.WEB_URL),"CORS_ORIGINS");
for(const key of ["UNUSED_UPLOAD_HOURS","CLOSED_UPLOAD_DAYS"]) check(Number(e[key])>0,key);
check(e.WEB_PROXY_SECRET?.length>=32,"WEB_PROXY_SECRET");
if (!process.argv.includes("--backend")) {
  check(web.WEB_PROXY_SECRET===e.WEB_PROXY_SECRET,"WEB_PROXY_SECRET mismatch");
  check(web.NEXT_PUBLIC_DATA_SOURCE==="api","NEXT_PUBLIC_DATA_SOURCE");
  for(const key of ["API_URL","NEXT_PUBLIC_API_URL","WEB_ORIGIN"]) check(https(web[key]),key);
  check(web.WEB_ORIGIN===e.WEB_URL,"WEB_ORIGIN / WEB_URL");
  for(const k of ["API_KEY","PROJECT_ID","MESSAGING_SENDER_ID","APP_ID","VAPID_KEY"]) check(web["NEXT_PUBLIC_FIREBASE_"+k],"NEXT_PUBLIC_FIREBASE_"+k);
}
try {
  const account=JSON.parse(readFileSync(e.FCM_SERVICE_ACCOUNT_PATH,"utf8"));
  check(account.private_key && account.client_email && account.project_id,"FCM_SERVICE_ACCOUNT_PATH");
  if(!process.argv.includes("--backend")) check(account.project_id===web.NEXT_PUBLIC_FIREBASE_PROJECT_ID,"Firebase project mismatch");
} catch {errors.add("FCM_SERVICE_ACCOUNT_PATH");}
console.log(errors.size ? "Review before hosting: "+[...errors].join(", ") : "Configuration checks passed. Live provider tests still required.");
process.exitCode=Number(errors.size>0);
