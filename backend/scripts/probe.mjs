import {setTimeout as wait} from "node:timers/promises";
import "dotenv/config";
const base = process.env.PROBE_URL || "http://127.0.0.1:3000";
const count=Number(process.env.PROBE_COUNT || 10);
const interval=Number(process.env.PROBE_INTERVAL_MS || 1000);
const token=process.env.PROBE_TEST_TOKEN;
if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(interval)||interval<0) throw Error("Invalid sampling parameters");
if(!/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw Error("Expected HTTPS or loopback");
const cases=[["health", "/api/health",2000]];
if(token) cases.push(["session","/api/auth/session",2000],["search","/api/drugs/search?q=pa",1000]);
for(const [name,path,target] of cases){
  const samples=[];
  let degraded=0;
  for(let i=0;i<count;i++){
    const start=performance.now();
    try {
      const res=await fetch(base+path,{redirect:"error",signal:AbortSignal.timeout(10000),
        headers: name==="health"?{}:{Authorization:"Bearer "+token}});
      const data=await res.json();
      if(!res.ok || (name==="health" && data.checks?.database!=="ok")) throw Error();
      if(name==="health" && data.checks.ai!=="ok") degraded++;
      samples.push(performance.now()-start);
    } catch { process.exitCode=1; }
    if(i+1<count) await wait(interval);
  }
  samples.sort((a,b)=>a-b);
  const p95=samples[Math.ceil(samples.length*.95)-1];
  console.log({name,count,interval,success:samples.length,degraded,p95ms:p95===undefined?null:Math.round(p95),target});
  if(!(p95<target)) process.exitCode=1;
}
