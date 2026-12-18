import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { list, insert, update, remove } from "./db";
import { scoreLead } from "./domain";
function key() {
  if (process.env.ENCRYPTION_KEY) return createHash("sha256").update(process.env.ENCRYPTION_KEY).digest();
  if (process.env.NODE_ENV === "production") throw new Error("Configure ENCRYPTION_KEY no servidor.");
  const file=path.join(process.cwd(),"data","encryption.key");
  mkdirSync(path.dirname(file),{recursive:true});
  if (!existsSync(file)) writeFileSync(file,randomBytes(32),{mode:0o600,flag:"wx"});
  return readFileSync(file);
}
export function seal(value:any) {
  const iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",key(),iv);
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(value),"utf8"),cipher.final()]);
  return [iv,cipher.getAuthTag(),encrypted].map(b=>b.toString("base64")).join(".");
}
function unseal(value:string) {
  const [iv,tag,data]=value.split(".").map(x=>Buffer.from(x,"base64"));
  const decipher=createDecipheriv("aes-256-gcm",key(),iv); decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(data),decipher.final()]).toString());
}
export async function connection(ws:string,kind:string):Promise<any> {
  const c=(await list("integrations",ws)).find((x:any)=>x.kind===kind);
  return c ? {...unseal(c.secret),id:c.id} : null;
}
export async function saveConnection(ws:string,kind:string,value:any) {
  const old=await connection(ws,kind);
  const data={kind,secret:seal(value)};
  if (old) await update("integrations",ws,old.id,data); else await insert("integrations",ws,data);
}
export async function disconnect(ws:string,kind:string) {
  const old=await connection(ws,kind); if (old) await remove("integrations",ws,old.id);
}
export async function publicConnections(ws:string) {
  return (await list("integrations",ws)).map((x:any)=>({kind:x.kind}));
}
async function request(url:string, secret:string, method="GET", body?:any, extra:Record<string,string>={}) {
  const res=await fetch(url,{method,headers:{Authorization:"Bearer "+secret,Accept:"application/json","Content-Type":"application/json",...extra},body:body===undefined ? undefined : JSON.stringify(body),signal:AbortSignal.timeout(25000),cache:"no-store"});
  if (!res.ok) throw new Error("O provedor respondeu com erro " + res.status + ". Verifique as permissões e a configuração.");
  if (res.status===204) return {};
  return res.json();
}
const source="https://api.pesquisaempresas.com.br/api/v1";
const render="https://api.render.com/v1";
const github="https://api.github.com";
const ghHeaders={"X-GitHub-Api-Version":"2022-11-28","User-Agent":"ProspectWeb"};
export const cnaes:Record<string,string> = {"Restaurantes":"5611201","Barbearias":"9602501","Salões de beleza":"9602502","Clínicas":"8630503","Academias":"9313100","Oficinas":"4520001","Pet shops":"4789004","Imobiliárias":"6821801","Hotéis":"5510801","Lojas":"4712100","Prestadores de serviços":"8121400"};
export async function municipalities(ws:string,uf:string) {
  const c=await connection(ws,"pesquisa"); if (!c) throw new Error("Conecte uma fonte em Integrações.");
  return request(source+"/municipios?uf="+encodeURIComponent(uf),c.key);
}
export async function searchCompanies(ws:string,filters:any) {
  const c=await connection(ws,"pesquisa"); if (!c) throw new Error("Conecte a fonte Pesquisa Empresas em Integrações.");
  const code=cnaes[filters.segment]; if (!code) throw new Error("Segmento inválido.");
  const body:any={uf:filters.state,cnaes:code,situacaoCadastral:"02",pageSize:Math.min(50,Math.max(1,Number(filters.limit)||20))};
  if (filters.municipality) body.municipios=String(filters.municipality);
  if (filters.name) body.nome=String(filters.name).slice(0,100);
  const result=await request(source+"/empresas/busca",c.key,"POST",body);
  const rows=Array.isArray(result.results) ? result.results : [];
  let added=0;
  const existing=new Set((await list("leads",ws)).map((l:any)=>l.sourceId));
  for (const r of rows) {
    const sourceId=String(r.cnpj || "").replace(/\D/g,""); if (sourceId.length!==14 || existing.has(sourceId)) continue;
    const lead:any={name:r.nomeFantasia || r.nome_fantasia || r.razaoSocial || r.razao_social || sourceId,segment:filters.segment,city:r.municipio || r.cidade || "",state:r.uf || filters.state,address:[r.logradouro,r.numero,r.bairro].filter(Boolean).join(", "),phone:r.telefone || "",website:"",websiteKnown:false,social:"",source:"Pesquisa Empresas",sourceId,stage:"Lead encontrado",demo:false};
    Object.assign(lead,scoreLead(lead));
    try { await insert("leads",ws,lead,sourceId); added++; existing.add(sourceId); } catch { /* duplicate from concurrent search */ }
  }
  await insert("search_jobs",ws,{filters,added,status:"Concluída"});
  return {added,received:rows.length};
}
export async function connectProvider(ws:string,kind:string,value:any) {
  if (kind==="pesquisa") { await request(source+"/ufs",value.key); await saveConnection(ws,kind,{key:value.key}); return {}; }
  if (kind==="render") {
    const owners=await request(render+"/owners?limit=100",value.key);
    const choices=owners.map((x:any)=>x.owner || x).map((x:any)=>({id:x.id,name:x.name}));
    if (!choices.length) throw new Error("Nenhum workspace acessível.");
    await saveConnection(ws,kind,{key:value.key,owners:choices,ownerId:choices[0].id}); return {owners:choices};
  }
  if (kind==="github") {
    if (!/^[\w.-]+\/[\w.-]+$/.test(value.repo || "")) throw new Error("Informe o repositório como organização/repositório.");
    const repo=await request(github+"/repos/"+value.repo,value.key,"GET",undefined,ghHeaders);
    if (!repo.permissions?.push) throw new Error("A chave precisa de permissão de escrita no repositório.");
    await saveConnection(ws,kind,{key:value.key,repo:value.repo,branch:repo.default_branch}); return {};
  }
  throw new Error("Integração inválida.");
}
export async function renderOwner(ws:string,ownerId:string) {
  const c=await connection(ws,"render");
  if (!c?.owners?.some((o:any)=>o.id===ownerId)) throw new Error("Workspace inválido.");
  await saveConnection(ws,"render",{key:c.key,owners:c.owners,ownerId});
}
export async function integrationOptions(ws:string) {
  const c=await connection(ws,"render"); return {owners:c?.owners || [],ownerId:c?.ownerId || ""};
}
export async function publish(ws:string,project:any) {
  const r=await connection(ws,"render"), g=await connection(ws,"github");
  if (!r || !g) throw new Error("Conecte Render e GitHub antes de publicar.");
  const repo=github+"/repos/"+g.repo, branch="prospectweb-"+project.id;
  let dep=(await list("deployments",ws)).find((d:any)=>d.projectId===project.id);
  const parent=dep?.commit || (await request(repo+"/git/ref/heads/"+encodeURIComponent(g.branch),g.key,"GET",undefined,ghHeaders)).object.sha;
  const files={...project.files};
  files["index.html"]=String(files["index.html"]).replace(/<head([^>]*)>/i,'<head$1><meta name="robots" content="noindex,nofollow">').replace(/<body([^>]*)>/i,'<body$1><div style="padding:6px;text-align:center;background:#20233e;color:white;font:12px Arial">Demonstração não oficial</div>');
  const tree=await request(repo+"/git/trees",g.key,"POST",{tree:Object.entries(files).map(([p,content])=>({path:p,mode:"100644",type:"blob",content}))},ghHeaders);
  const commit=await request(repo+"/git/commits",g.key,"POST",{message:"Publicar demonstração ProspectWeb",tree:tree.sha,parents:[parent]},ghHeaders);
  if (dep) await request(repo+"/git/refs/heads/"+branch,g.key,"PATCH",{sha:commit.sha,force:false},ghHeaders);
  else await request(repo+"/git/refs",g.key,"POST",{ref:"refs/heads/"+branch,sha:commit.sha},ghHeaders);
  if (!dep) {
    const created=await request(render+"/services",r.key,"POST",{type:"static_site",name:"pw-"+project.id.slice(0,12),ownerId:r.ownerId,repo:"https://github.com/"+g.repo,branch,autoDeployTrigger:"commit",serviceDetails:{buildCommand:"echo ready",publishPath:"."}});
    dep=await insert("deployments",ws,{projectId:project.id,serviceId:created.service.id,commit:commit.sha,status:"building"});
  } else dep=await update("deployments",ws,dep.id,{commit:commit.sha,status:"building"});
  return dep;
}
export async function deploymentStatus(ws:string,dep:any) {
  const r=await connection(ws,"render"); if (!r) throw new Error("Render desconectado.");
  const rows=await request(render+"/services/"+dep.serviceId+"/deploys?limit=1",r.key);
  const latest=rows[0]?.deploy || rows[0];
  if (latest?.status==="live" && latest?.commit?.id===dep.commit) {
    const service=await request(render+"/services/"+dep.serviceId,r.key);
    const url=service.serviceDetails?.url;
    await update("deployments",ws,dep.id,{status:"live",url});
    await update("projects",ws,dep.projectId,{status:"Publicado",url});
    return {status:"live",url};
  }
  const status=latest?.status || "building";
  await update("deployments",ws,dep.id,{status}); return {status};
}
export async function deploymentLogs(ws:string,dep:any) {
  const r=await connection(ws,"render"); if (!r) throw new Error("Render desconectado.");
  return request(render+"/logs?resource="+encodeURIComponent(dep.serviceId)+"&limit=100",r.key);
}
export async function deleteDeployment(ws:string,dep:any) {
  const r=await connection(ws,"render"); if (!r) throw new Error("Render desconectado.");
  await request(render+"/services/"+dep.serviceId,r.key,"DELETE");
  await remove("deployments",ws,dep.id);
}
