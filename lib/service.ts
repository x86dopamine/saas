import { list, insert, get, update, remove, query, audit } from "./db";
import { makePrompt, validateFiles, scoreLead, stages, segments } from "./domain";
import { connectProvider, disconnect, publicConnections, integrationOptions, renderOwner, municipalities, searchCompanies, publish, deploymentStatus, deploymentLogs, deleteDeployment } from "./integrations";
import { unzipSync, strFromU8 } from "fflate";
import { Queue } from "bullmq";
import IORedis from "ioredis";
export const defaultPlans = {
  Gratuito:{leads:100,projects:5,price:0}, Pro:{leads:1000,projects:100,price:99}, Agência:{leads:5000,projects:500,price:299}
};
export async function plans():Promise<any> {
  const [r]=await query("SELECT data FROM platform_settings WHERE id=?",["plans"]);
  return r ? JSON.parse(r.data) : defaultPlans;
}
export async function snapshot(user:any) {
  const ws=user.workspace;
  const [leads,projects,prompts,activities,jobs,connections,options,subscriptions,deployments,notifications]=await Promise.all([
    list("leads",ws),list("projects",ws),list("prompts",ws),list("crm_activities",ws),list("search_jobs",ws),
    publicConnections(ws),integrationOptions(ws),list("subscriptions",ws),list("deployments",ws),list("notifications",ws)
  ]);
  return {user,leads,projects,prompts,activities,jobs,connections,options,plan:subscriptions[0]?.plan || "Gratuito",plans:await plans(),deployments,notifications};
}
async function required(table:string,ws:string,key:string):Promise<any> {
  const obj=await get(table,ws,key); if (!obj) throw new Error("Registro não encontrado."); return obj;
}
async function limit(ws:string,table:"leads"|"projects") {
  const sub=(await list("subscriptions",ws))[0] as any;
  const p=(await plans())[sub?.plan || "Gratuito"] || defaultPlans.Gratuito;
  if ((await list(table,ws)).length>=p[table]) throw new Error("Limite do plano atingido.");
}
function cleanText(value:any,max=500) { return String(value || "").trim().slice(0,max); }
export async function act(user:any,b:any) {
  const ws=user.workspace, action=b.action;
  if (action==="search") {
    if (!segments.includes(b.segment) || !/^[A-Z]{2}$/.test(b.state || "")) throw new Error("Selecione segmento e estado válidos.");
    if (user.demo) throw new Error("Crie uma conta para conectar uma fonte de prospecção.");
    await limit(ws,"leads"); return searchCompanies(ws,b);
  }
  if (action==="municipalities") return municipalities(ws,cleanText(b.state,2));
  if (action==="lead.create") {
    if (!cleanText(b.name) || !segments.includes(b.segment)) throw new Error("Informe nome e segmento.");
    await limit(ws,"leads");
    const lead:any={name:cleanText(b.name,120),segment:b.segment,city:cleanText(b.city,100),state:cleanText(b.state,2).toUpperCase(),address:cleanText(b.address),phone:cleanText(b.phone,30),website:cleanText(b.website),websiteKnown:!!b.websiteKnown,social:cleanText(b.social),source:"Cadastro manual",stage:"Lead encontrado"};
    if (lead.website && !/^https?:\/\//i.test(lead.website)) throw new Error("Informe um site com https:// ou http://.");
    Object.assign(lead,scoreLead(lead)); return insert("leads",ws,lead);
  }
  if (action==="lead.update") {
    const lead=await required("leads",ws,b.id);
    if (!stages.includes(b.stage)) throw new Error("Etapa inválida.");
    if (b.stage==="Site publicado" && !lead.demo && !(await list("deployments",ws)).some((d:any)=>d.leadId===b.id && d.status==="live")) throw new Error("Confirme a publicação pelo Render primeiro.");
    await update("leads",ws,b.id,{stage:b.stage,notes:cleanText(b.notes,5000),proposal:Math.max(0,Number(b.proposal)||0),followup:cleanText(b.followup,30),contactDate:cleanText(b.contactDate,30),responsible:cleanText(b.responsible,100)});
    return insert("crm_activities",ws,{leadId:b.id,stage:b.stage,note:cleanText(b.notes,5000)});
  }
  if (action==="lead.delete") { await required("leads",ws,b.id); return remove("leads",ws,b.id); }
  if (action==="prompt.generate") {
    const lead=await required("leads",ws,b.leadId);
    const provider=["ChatGPT","Claude","Gemini","Outra IA"].includes(b.provider) ? b.provider : "ChatGPT";
    const prompt=await insert("prompts",ws,{leadId:lead.id,provider,content:makePrompt(lead,provider)});
    if (stages.indexOf(lead.stage)<2) await update("leads",ws,lead.id,{stage:"Prompt gerado"});
    return prompt;
  }
  if (action==="prompt.save") {
    await required("prompts",ws,b.id); return update("prompts",ws,b.id,{content:cleanText(b.content,30000)});
  }
  if (action==="project.create") {
    await limit(ws,"projects");
    const lead=await required("leads",ws,b.leadId), files=validateFiles(b.files || {});
    const project=await insert("projects",ws,{name:cleanText(b.name,120) || lead.name,leadId:lead.id,files,status:"Em desenvolvimento"});
    await insert("project_versions",ws,{projectId:project.id,files});
    await update("leads",ws,lead.id,{stage:"Site em desenvolvimento"}); return project;
  }
  if (action==="project.zip") {
    const raw=Buffer.from(String(b.base64 || ""),"base64");
    if (raw.length>2_000_000) throw new Error("ZIP excede 2 MB.");
    let total=0, count=0;
    const unpacked=unzipSync(raw,{filter:(f)=>{total+=f.originalSize; count++; if(total>2_000_000 || count>100) throw new Error("ZIP excede os limites."); return !f.name.endsWith("/");}});
    const files:Record<string,string>={};
    for (const [name,bytes] of Object.entries(unpacked)) files[name]=strFromU8(bytes);
    return validateFiles(files);
  }
  if (action==="project.save") {
    await required("projects",ws,b.id); const files=validateFiles(b.files || {});
    await insert("project_versions",ws,{projectId:b.id,files});
    return update("projects",ws,b.id,{files, status:"Em desenvolvimento"});
  }
  if (action==="project.versions") { await required("projects",ws,b.id); return (await list("project_versions",ws)).filter((v:any)=>v.projectId===b.id); }
  if (action==="project.restore") {
    await required("projects",ws,b.id); const v=await required("project_versions",ws,b.versionId);
    if (v.projectId!==b.id) throw new Error("Versão inválida.");
    await insert("project_versions",ws,{projectId:b.id,files:v.files}); return update("projects",ws,b.id,{files:v.files,status:"Em desenvolvimento"});
  }
  if (action==="project.duplicate") {
    await limit(ws,"projects"); const p=await required("projects",ws,b.id);
    return insert("projects",ws,{name:p.name+" — cópia",leadId:p.leadId,files:p.files,status:"Em desenvolvimento"});
  }
  if (action==="project.delete") {
    await required("projects",ws,b.id);
    if ((await list("deployments",ws)).some((d:any)=>d.projectId===b.id)) throw new Error("Exclua a publicação no Render antes de excluir o projeto.");
    for (const v of await list("project_versions",ws)) if ((v as any).projectId===b.id) await remove("project_versions",ws,v.id);
    return remove("projects",ws,b.id);
  }
  if (action.startsWith("integration.") || action.startsWith("deploy.")) {
    if (user.demo || user.memberRole!=="owner") throw new Error("Entre em uma conta proprietária para configurar integrações.");
    if (action==="integration.connect") return connectProvider(ws,b.kind,{key:cleanText(b.key,1000),repo:cleanText(b.repo,200)});
    if (action==="integration.disconnect") return disconnect(ws,b.kind);
    if (action==="integration.owner") return renderOwner(ws,b.ownerId);
    if (action==="deploy.publish") {
      if (b.authorized!==true) throw new Error("Autorize a publicação.");
      const p=await required("projects",ws,b.id); validateFiles(p.files);
      const d=await publish(ws,p); await audit(ws,"Publicação solicitada: "+p.name); return d;
    }
    const d=await required("deployments",ws,b.id);
    if (action==="deploy.status") {
      const result=await deploymentStatus(ws,d);
      if ((result as any).status==="live") {
        const p=await required("projects",ws,d.projectId);
        await update("deployments",ws,d.id,{leadId:p.leadId});
        await update("leads",ws,p.leadId,{stage:"Site publicado",demoUrl:(result as any).url});
      }
      return result;
    }
    if (action==="deploy.logs") return deploymentLogs(ws,d);
    if (action==="deploy.delete") return deleteDeployment(ws,d);
  }
  if (action==="schedule.create") {
    if (user.demo || !process.env.REDIS_URL) throw new Error("Configure uma conta e REDIS_URL para buscas recorrentes.");
    if (!segments.includes(b.segment) || !/^[A-Z]{2}$/.test(b.state || "")) throw new Error("Filtros inválidos.");
    const every=Math.max(24,Math.min(168,Number(b.hours)||24));
    const redis=new IORedis(process.env.REDIS_URL,{maxRetriesPerRequest:null});
    const queue=new Queue("prospect-search",{connection:redis});
    try {
      const job=await insert("search_jobs",ws,{filters:{segment:b.segment,state:b.state,municipality:b.municipality},status:"Agendada",hours:every});
      await queue.upsertJobScheduler(job.id,{every:every*3600000},{name:"search",data:{ws,jobId:job.id},opts:{attempts:3,backoff:{type:"exponential",delay:60000}}});
      return job;
    } finally { await queue.close(); await redis.quit(); }
  }
  if (action==="schedule.delete") {
    await required("search_jobs",ws,b.id);
    if (!process.env.REDIS_URL) throw new Error("Redis não configurado.");
    const redis=new IORedis(process.env.REDIS_URL,{maxRetriesPerRequest:null}), queue=new Queue("prospect-search",{connection:redis});
    try { await queue.removeJobScheduler(b.id); return remove("search_jobs",ws,b.id); } finally { await queue.close(); await redis.quit(); }
  }
  if (action==="account.profile") {
    if (!cleanText(b.name,100)) throw new Error("Informe seu nome.");
    await query("UPDATE users SET name=? WHERE id=?",[cleanText(b.name,100),user.id]); return {};
  }
  if (action==="account.delete") {
    if (user.memberRole!=="owner") throw new Error("Permissão insuficiente.");
    if ((await list("deployments",ws)).length) throw new Error("Exclua as publicações antes de apagar a conta.");
    await query("DELETE FROM workspaces WHERE id=?",[ws]); await query("DELETE FROM users WHERE id=?",[user.id]); return {};
  }
  if (action==="admin.plans") {
    if (user.role!=="admin") throw new Error("Permissão insuficiente.");
    const result:any={};
    for (const name of ["Gratuito","Pro","Agência"]) {
      const p=b.plans?.[name]; if (!p || ![p.leads,p.projects,p.price].every((n:any)=>Number.isFinite(n)&&n>=0)) throw new Error("Limites inválidos.");
      result[name]={leads:Math.floor(p.leads),projects:Math.floor(p.projects),price:p.price};
    }
    await query("DELETE FROM platform_settings WHERE id=?",["plans"]);
    await query("INSERT INTO platform_settings (id,data) VALUES (?,?)",["plans",JSON.stringify(result)]); return {};
  }
  throw new Error("Ação desconhecida.");
}
