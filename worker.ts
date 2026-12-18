import { Worker } from "bullmq";
import IORedis from "ioredis";
import { get, update } from "./lib/db";
import { searchCompanies } from "./lib/integrations";
if (!process.env.REDIS_URL) throw new Error("Configure REDIS_URL.");
const redis=new IORedis(process.env.REDIS_URL,{maxRetriesPerRequest:null});
const worker=new Worker("prospect-search",async job=>{
  const {ws,jobId}=job.data;
  const record:any=await get("search_jobs",ws,jobId);
  if (!record || record.status!=="Agendada") return;
  try {
    const result=await searchCompanies(ws,record.filters);
    return result;
  } catch(e) { console.error("Busca agendada falhou",e); throw e; }
},{connection:redis,limiter:{max:10,duration:60000}});
worker.on("failed",async(job)=>{if(job && job.attemptsMade>=3) await update("search_jobs",job.data.ws,job.data.jobId,{lastError:"Falha na última execução."});});
for (const signal of ["SIGTERM","SIGINT"] as const) process.on(signal,async()=>{await worker.close();await redis.quit();process.exit(0);});
