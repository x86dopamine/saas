"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { LayoutDashboard, Search, UsersRound, PanelsTopLeft, Columns3, Plug, Settings, PanelLeftClose, Menu, Sun, Moon, ChevronDown, ArrowRight, Plus, X, Sparkles, Code2, Globe2, Copy, Monitor, Tablet, Smartphone, Maximize2, Download, Trash2, Upload, Check, LogIn, UserRound, ShieldCheck, SlidersHorizontal, FolderOpen, ExternalLink, RefreshCw, FileCode2, Save, CircleHelp, LogOut } from "lucide-react";
import { Dashboard, LeadTable, CompanyIcon, stageClass } from "./dashboard";
import { segments, stages, validateFiles } from "@/lib/domain";
const Editor=dynamic(()=>import("@uiw/react-codemirror"),{ssr:false});
const nav=[
  {key:"overview",label:"Visão geral",icon:LayoutDashboard},{key:"search",label:"Prospecção",icon:Search},
  {key:"leads",label:"Leads",icon:UsersRound},{key:"projects",label:"Projetos",icon:PanelsTopLeft},
  {key:"crm",label:"CRM",icon:Columns3},{key:"integrations",label:"Integrações",icon:Plug},
  {key:"settings",label:"Configurações",icon:Settings}
];
const states="AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const blankSearch={segment:"Restaurantes",state:"CE",municipality:"",name:"",limit:20,hours:24};
async function api(action:string,fields:any={}) {
  const r=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...fields})});
  const j=await r.json(); if (!r.ok) throw new Error(j.error || "Falha na operação."); return j.result ?? j;
}
function Brand() {
  return <div className="brand"><svg viewBox="0 0 38 38" aria-hidden><path d="M19 2 35 11 19 20 3 11Z" fill="#a399ff"/><path d="m3 16 16 9 16-9v6l-16 9L3 22Z" fill="#7768ee"/><path d="m3 25 16 9 16-9v5L19 39 3 30Z" fill="#5949d3"/></svg><span>Prospect<span>Web</span></span></div>;
}
function Modal({title,subtitle,onClose,children,wide=false}:{title:string;subtitle?:string;onClose:()=>void;children:React.ReactNode;wide?:boolean}) {
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose()};window.addEventListener("keydown",f);return()=>window.removeEventListener("keydown",f)},[onClose]);
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className={"modal "+(wide?"wide":"")} role="dialog" aria-modal="true" aria-label={title}>
    <div className="modal-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={19}/></button></div>{children}</div></div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}) {return <label className="field"><span>{label}</span>{children}</label>}
export default function Workspace() {
  const [data,setData]=useState<any>(null),[page,setPage]=useState("overview"),[modal,setModal]=useState<any>(null);
  const [dark,setDark]=useState(false),[collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false);
  const [toast,setToast]=useState(""),[busy,setBusy]=useState(false),[filter,setFilter]=useState(""),[error,setError]=useState("");
  const [search,setSearch]=useState<any>(blankSearch),[cities,setCities]=useState<any[]>([]);
  const [form,setForm]=useState<any>({}),[files,setFiles]=useState<Record<string,string>>({"index.html":"<!doctype html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><title>Meu site</title></head><body><h1>Meu site</h1></body></html>"});
  const [fileName,setFileName]=useState("index.html"),[versions,setVersions]=useState<any[]>([]);
  const [device,setDevice]=useState("desktop"),[full,setFull]=useState(false),[logs,setLogs]=useState<any[]>([]);
  const [promptText,setPromptText]=useState(""),[provider,setProvider]=useState("ChatGPT");
  const [authMode,setAuthMode]=useState("login");
  async function refresh() {const r=await fetch("/api",{cache:"no-store"}); const j=await r.json(); if(!r.ok) throw new Error(j.error); setData(j);}
  useEffect(()=>{setDark(localStorage.getItem("pw-theme")==="dark"); refresh().catch(e=>setError(e.message));
    const p=new URLSearchParams(location.search); if(p.has("reset")){setAuthMode("reset");setForm({token:p.get("reset")});setModal({type:"auth"});}
    if(p.has("verified"))setToast("E-mail confirmado. Entre na sua conta.");
    if(p.has("authError"))setToast("Não foi possível validar o acesso.");
    if(location.search) history.replaceState(null,"",location.pathname);
  },[]);
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),4200);return()=>clearTimeout(t)}},[toast]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("pw-theme",dark?"dark":"light")},[dark]);
  function go(key:string){setPage(key);setMobile(false);setFilter("");setError("");}
  function open(type:string,obj?:any){setError("");setForm({});setModal({type,obj});setLogs([]);}
  const close=()=>{setModal(null);setError("");};
  async function run(action:string,fields:any={},message="",refreshData=true) {
    setBusy(true);setError("");
    try {const result=await api(action,fields);if(refreshData)await refresh();if(message)setToast(message);return result;}
    catch(e:any){setError(e.message);return null;} finally{setBusy(false)}
  }
  function showLead(l:any){open("lead",l.id);}
  const lead=data?.leads?.find((l:any)=>l.id===modal?.obj);
  const project=data?.projects?.find((p:any)=>p.id===modal?.obj);
  const prompt=data?.prompts?.find((p:any)=>p.id===modal?.obj);
  const filtered=useMemo(()=>(data?.leads || []).filter((l:any)=>(l.name+" "+l.city+" "+l.segment+" "+l.state).toLowerCase().includes(filter.toLowerCase())),[data,filter]);
  async function generate(l:any) {
    const r=await run("prompt.generate",{leadId:l.id,provider},"Prompt gerado.");
    if(r){setPromptText(r.content);setModal({type:"prompt",obj:r.id});}
  }
  function editProject(p:any){setFiles(p.files);setFileName("index.html");open("editor",p.id);}
  async function copy(text:string){try{await navigator.clipboard.writeText(text);setToast("Copiado para a área de transferência.");}catch{setError("Não foi possível copiar.");}}
  function previewHTML(f:Record<string,string>) {
    return (f["index.html"] || "").replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,(all,p)=>f[p.replace(/^\.\//,"")]!==undefined?"<style>"+f[p.replace(/^\.\//,"")]+"</style>":all)
      .replace(/<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,(all,p)=>f[p.replace(/^\.\//,"")]!==undefined?"<script>"+f[p.replace(/^\.\//,"")].replace(/<\/script/gi,"<\\/script")+"</script>":all);
  }
  async function zipFile(file?:File) {
    if(!file)return;
    if(file.size>2000000){setError("ZIP excede 2 MB.");return;}
    const bytes=new Uint8Array(await file.arrayBuffer()); let binary="";
    for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
    const r=await run("project.zip",{base64:btoa(binary)},"ZIP validado.",false);
    if(r){setFiles(r);setFileName("index.html");}
  }
  function download(p:any) {
    import("fflate").then(({zipSync,strToU8})=>{
      const bytes=zipSync(Object.fromEntries(Object.entries(p.files).map(([n,c])=>[n,strToU8(String(c))])));
      const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/zip"}));const a=document.createElement("a");a.href=url;a.download=p.name+".zip";a.click();URL.revokeObjectURL(url);
    });
  }
  const isActive=nav.find(n=>n.key===page);
  const auth=async()=>{const r=await run(authMode,{...form},"",false);if(!r)return;
    if(r.developmentLink){setToast("Link de desenvolvimento disponível.");setForm({...form,link:r.developmentLink});return;}
    if(r.message){setToast(r.message);setAuthMode("login");return;}
    await refresh();close();setToast("Acesso atualizado.");
  };
  const searchForm=<><div className="form-grid"><Field label="Segmento"><select value={search.segment} onChange={e=>setSearch({...search,segment:e.target.value})}>{segments.map(s=><option key={s}>{s}</option>)}</select></Field>
    <Field label="Estado"><select value={search.state} onChange={async e=>{setSearch({...search,state:e.target.value,municipality:""});setCities([]);const r=await run("municipalities",{state:e.target.value},"",false);if(Array.isArray(r))setCities(r);}}>{states.map(s=><option key={s}>{s}</option>)}</select></Field>
    <Field label="Cidade"><select value={search.municipality} onFocus={async()=>{if(!cities.length){const r=await run("municipalities",{state:search.state},"",false);if(Array.isArray(r))setCities(r)}}} onChange={e=>setSearch({...search,municipality:e.target.value})}><option value="">Todas as cidades</option>{cities.map((c:any)=><option key={c.codigo_tom} value={c.codigo_tom}>{c.municipio}</option>)}</select></Field>
    <Field label="Nome da empresa (opcional)"><input value={search.name} onChange={e=>setSearch({...search,name:e.target.value})} placeholder="Nome comercial"/></Field></div>
    <div className="actions"><button className="primary" disabled={busy} onClick={async()=>{const r=await run("search",search,"Busca concluída.");if(r){go("leads");close();}}}><Search size={16}/> Buscar empresas</button>
    <button className="secondary" disabled={busy} onClick={()=>run("schedule.create",search,"Busca recorrente agendada.")}>Agendar busca diária</button></div></>;
  return <div className={"shell "+(collapsed?"collapsed":"")}>
    {mobile&&<div className="mobile-shade" onClick={()=>setMobile(false)}/>}
    <aside className={"sidebar "+(mobile?"mobile-open":"")}><div className="brand-row"><Brand/><button className="side-toggle" onClick={()=>{setCollapsed(!collapsed);setMobile(false)}} aria-label="Recolher menu"><PanelLeftClose size={18}/></button></div>
      <div className="side-label">Workspace</div><div className="side-workspace"><div className="workspace-mark"><LayersMark/></div><div><strong>Área de trabalho</strong><small>{data?.user?.demo?"Demonstração":"Workspace pessoal"}</small></div><ChevronDown size={15}/></div>
      <div className="side-label nav-label">Navegação</div><nav>{nav.map((n,i)=><div key={n.key}>{i===5&&<div className="side-divider"/>}<button className={"nav-item "+(page===n.key?"active":"")} onClick={()=>go(n.key)} title={n.label}><n.icon size={19} strokeWidth={1.8}/><span>{n.label}</span>{page===n.key&&<i/>}</button></div>)}</nav>
      <div className="side-bottom"><div className="side-profile"><div className="avatar">{data?.user?.demo?"DW":(data?.user?.name || "U").slice(0,2).toUpperCase()}</div><div><strong>{data?.user?.demo?"Conta de demonstração":data?.user?.name || "Sua conta"}</strong><small>{data?.user?.demo?"Acesso exploratório":"Workspace pessoal"}</small></div><button className="side-toggle" onClick={()=>{setAuthMode("login");open("auth")}} aria-label="Acessar conta"><ChevronDown size={16}/></button></div></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb"><button className="icon-btn mobile-menu" onClick={()=>setMobile(true)}><Menu size={20}/></button><span>Workspace</span><span className="slash">/</span><strong>{isActive?.label}</strong></div>
      <div className="top-actions">{data?.user?.demo&&<span className="demo-pill"><i/> Demonstração</span>}<button className="icon-btn" onClick={()=>setDark(!dark)} aria-label="Alternar tema">{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
      <button className="top-avatar" onClick={()=>{setAuthMode("login");open("auth")}} aria-label="Conta">{data?.user?.demo?<UserRound size={17}/>:data?.user?.name?.[0] || <UserRound size={17}/>}</button></div></header>
      <div className="content">
      {!data&&<div className="empty">{error || "Carregando workspace…"}</div>}
      {data&&!data.user&&<div className="empty"><h1>Acesse seu workspace</h1><button className="primary" onClick={()=>open("auth")}>Entrar</button></div>}
      {data?.user&&page==="overview"&&<Dashboard data={data} onSearch={()=>go("search")} onLead={showLead} onAll={()=>go("leads")}/>}
      {data?.user&&page==="search"&&<><div className="page-heading"><div><h1>Prospecção</h1><p>Encontre empresas por segmento e localização.</p></div><button className="secondary" onClick={()=>open("manual")}><Plus size={16}/> Cadastro manual</button></div>
      <section className="panel form-panel"><h2>Nova busca</h2><p>Consulte a fonte comercial conectada ao workspace.</p>{searchForm}</section>
      <section className="panel form-panel"><h2>Histórico de buscas</h2>{data.jobs.length?data.jobs.map((j:any)=><div className="list-row" key={j.id}><span>{j.filters?.segment} · {j.filters?.state}</span><b>{j.status}</b>{j.status==="Agendada"&&<button className="secondary" onClick={()=>run("schedule.delete",{id:j.id},"Agendamento removido.")}>Remover</button>}</div>):<p>Nenhuma busca realizada.</p>}</section></>}
      {data?.user&&page==="leads"&&<><div className="page-heading"><div><h1>Leads</h1><p>Gerencie e qualifique suas oportunidades comerciais.</p></div><button className="primary" onClick={()=>open("manual")}><Plus size={16}/> Novo lead</button></div>
        <div className="filterbox"><Search size={17}/><input placeholder="Buscar por empresa, cidade ou segmento" value={filter} onChange={e=>setFilter(e.target.value)}/></div><LeadTable leads={filtered} onLead={showLead} all/></>}
      {data?.user&&page==="projects"&&<><div className="page-heading"><div><h1>Projetos</h1><p>Biblioteca de sites demonstrativos.</p></div><button className="primary" onClick={()=>{open("import");setFiles({"index.html":"<!doctype html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\"></head><body></body></html>"});setFileName("index.html")}}><Upload size={16}/> Importar código</button></div>
        <div className="project-grid">{data.projects.map((p:any)=><section className="panel project-card" key={p.id}><div className="project-art"><PanelsTopLeft size={34}/></div><h2>{p.name}</h2><p>{p.status}</p><div className="actions"><button className="secondary" onClick={()=>editProject(p)}><Code2 size={15}/> Editar</button><button className="secondary" onClick={()=>{setFiles(p.files);open("preview",p.id)}}><Monitor size={15}/> Visualizar</button><button className="icon-btn" onClick={()=>download(p)} aria-label="Baixar"><Download size={16}/></button>
        {data.deployments.some((d:any)=>d.projectId===p.id)&&<button className="secondary" onClick={()=>open("deployment",data.deployments.find((d:any)=>d.projectId===p.id).id)}>Acompanhar deploy</button>}</div></section>)}</div>
        {!data.projects.length&&<div className="panel empty">Nenhum projeto. Importe código para começar.</div>}</>}
      {data?.user&&page==="crm"&&<><div className="page-heading"><div><h1>CRM</h1><p>Acompanhe cada oportunidade no funil comercial.</p></div></div><div className="kanban">{stages.map(s=><section className="kanban-col" key={s}><h3>{s} <span>{data.leads.filter((l:any)=>l.stage===s).length}</span></h3>{data.leads.filter((l:any)=>l.stage===s).map((l:any)=><button key={l.id} className="kanban-card" onClick={()=>showLead(l)}><strong>{l.name}</strong><small>{l.city} · Score {l.score}</small></button>)}</section>)}</div></>}
      {data?.user&&page==="integrations"&&<><div className="page-heading"><div><h1>Integrações</h1><p>Conecte os serviços usados na prospecção e publicação.</p></div></div>
        {[["pesquisa","Pesquisa Empresas","Fonte autorizada de dados comerciais por CNPJ."],["github","GitHub","Repositório dedicado para os arquivos dos sites."],["render","Render","Publicação de sites estáticos e acompanhamento de deploy."]].map(([k,n,d])=><section className="panel integration-row" key={k}><span className="metric-icon violet"><Plug size={20}/></span><div><h2>{n}</h2><p>{d}</p></div><span className="badge gray">{data.connections.some((c:any)=>c.kind===k)?"Conectado":"Desconectado"}</span>
          <button className="secondary" onClick={()=>{open("integration",k);setForm({kind:k})}}>{data.connections.some((c:any)=>c.kind===k)?"Gerenciar":"Conectar"}</button></section>)}
        {data.options?.owners?.length>0&&<section className="panel form-panel"><Field label="Workspace Render"><select value={data.options.ownerId} onChange={e=>run("integration.owner",{ownerId:e.target.value},"Workspace atualizado.")}>{data.options.owners.map((o:any)=><option value={o.id} key={o.id}>{o.name}</option>)}</select></Field></section>}</>}
      {data?.user&&page==="settings"&&<><div className="page-heading"><div><h1>Configurações</h1><p>Gerencie seu perfil e sua conta.</p></div></div><section className="panel form-panel"><h2>Perfil</h2><Field label="Nome"><input defaultValue={data.user.name} onChange={e=>setForm({name:e.target.value})}/></Field><p>{data.user.demo?"Conta de demonstração":data.user.email}</p><div className="actions"><button className="primary" onClick={()=>run("account.profile",{name:form.name || data.user.name},"Perfil salvo.")}>Salvar perfil</button><button className="secondary" onClick={()=>{setAuthMode("login");open("auth")}}><LogIn size={16}/> Acessar conta</button><button className="secondary" onClick={async()=>{await run("logout",{},"Sessão encerrada.",false);await refresh();go("overview")}}><LogOut size={16}/> Sair</button></div></section>
        <section className="panel form-panel"><h2>Plano atual</h2><p>{data.plan} · {data.plans[data.plan]?.leads} leads e {data.plans[data.plan]?.projects} projetos</p></section>
        <section className="panel form-panel"><h2>Dados da conta</h2><div className="actions"><button className="secondary" onClick={()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="workspace.json";a.click();URL.revokeObjectURL(u)}}>Exportar dados</button><button className="danger" onClick={()=>open("deleteAccount")}>Excluir conta</button></div></section></>}
      </div>
    </main>
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
    {error&&!modal&&<div className="toast error-toast">{error}<button onClick={()=>setError("")}><X size={15}/></button></div>}
    {modal?.type==="auth"&&<Modal title={authMode==="register"?"Criar conta":authMode==="forgot"?"Recuperar senha":authMode==="reset"?"Nova senha":"Acessar conta"} subtitle="Entre no seu workspace ProspectWeb." onClose={close}>
      <div className="modal-body">{authMode==="register"&&<Field label="Nome"><input value={form.name || ""} onChange={e=>setForm({...form,name:e.target.value})}/></Field>}
      {authMode!=="reset"&&<Field label="E-mail"><input type="email" value={form.email || ""} onChange={e=>setForm({...form,email:e.target.value})}/></Field>}
      {authMode!=="forgot"&&<Field label="Senha"><input type="password" value={form.password || ""} onChange={e=>setForm({...form,password:e.target.value})}/></Field>}
      {form.link&&<a href={form.link}>Abrir link de confirmação ou recuperação local</a>}
      <div className="actions"><button className="primary" disabled={busy} onClick={auth}>{authMode==="login"?"Entrar":authMode==="register"?"Criar conta":authMode==="reset"?"Salvar senha":"Enviar instruções"}</button>
      {authMode==="login"&&<a className="secondary" href="/api/google">Continuar com Google</a>}</div>
      <div className="auth-links">{["login","register","forgot"].filter(m=>m!==authMode).map(m=><button className="text-button" key={m} onClick={()=>{setAuthMode(m);setForm({});setError("")}}>{m==="login"?"Entrar":m==="register"?"Criar conta":"Esqueci a senha"}</button>)}</div></div></Modal>}
    {modal?.type==="lead"&&lead&&<Modal title={lead.name} subtitle={lead.segment+" · "+lead.city+", "+lead.state} onClose={close}><div className="modal-body">
      <div className="detail-score"><ShieldCheck size={20}/><strong>Lead Score {lead.score}</strong><span className="badge green">{lead.opportunity} oportunidade</span></div>
      <ul className="reasons">{(lead.reasons || []).map((r:any)=><li key={r.label}>{r.label} <small>+{r.points} · {r.type}</small></li>)}</ul>
      <Field label="Etapa"><select value={form.stage ?? lead.stage} onChange={e=>setForm({...form,stage:e.target.value})}>{stages.map(s=><option key={s}>{s}</option>)}</select></Field>
      <Field label="Observações"><textarea value={form.notes ?? lead.notes ?? ""} onChange={e=>setForm({...form,notes:e.target.value})}/></Field>
      <Field label="Valor da proposta (R$)"><input type="number" min="0" value={form.proposal ?? lead.proposal ?? ""} onChange={e=>setForm({...form,proposal:e.target.value})}/></Field>
      <Field label="Próximo acompanhamento"><input type="date" value={form.followup ?? lead.followup ?? ""} onChange={e=>setForm({...form,followup:e.target.value})}/></Field>
      <Field label="Ferramenta de IA"><select value={provider} onChange={e=>setProvider(e.target.value)}>{["ChatGPT","Claude","Gemini","Outra IA"].map(p=><option key={p}>{p}</option>)}</select></Field>
      <div className="actions"><button className="primary" disabled={busy} onClick={()=>generate(lead)}><Sparkles size={16}/> Gerar site com IA</button><button className="secondary" onClick={async()=>{if(await run("lead.update",{id:lead.id,stage:lead.stage,...lead,...form},"Lead atualizado."))close()}}>Salvar alterações</button></div>
      {lead.demoUrl&&<a href={lead.demoUrl} target="_blank" rel="noreferrer">Abrir demonstração <ExternalLink size={14}/></a>}
      <button className="text-button" onClick={()=>{setForm({leadId:lead.id});setFiles({"index.html":""});setFileName("index.html");setModal({type:"import"});}}>Importar código</button>
      <button className="text-button" onClick={()=>{setForm({message:"Olá! Preparei uma demonstração não oficial de um site para "+lead.name+". Posso compartilhar a ideia com vocês?"});setModal({type:"message",obj:lead.id});}}>Preparar mensagem comercial</button>
    </div></Modal>}
    {modal?.type==="prompt"&&prompt&&<Modal title="Prompt personalizado" subtitle="Copie para sua ferramenta de IA e importe os arquivos gerados." onClose={close}><div className="modal-body"><textarea className="prompt-area" value={promptText} onChange={e=>setPromptText(e.target.value)}/>
      <div className="actions"><button className="primary" onClick={()=>copy(promptText)}><Copy size={16}/> Copiar prompt</button><button className="secondary" onClick={()=>run("prompt.save",{id:prompt.id,content:promptText},"Prompt salvo.")}>Salvar</button>
      <button className="secondary" onClick={()=>{setForm({leadId:prompt.leadId});setFiles({"index.html":""});setFileName("index.html");setModal({type:"import"});}}>Importar código</button></div></div></Modal>}
    {modal?.type==="manual"&&<Modal title="Cadastrar lead" onClose={close}><div className="modal-body">
      {["name","city","state","phone","website","social"].map((k,i)=><Field key={k} label={["Nome da empresa","Cidade","Estado (UF)","Telefone comercial","Site atual","Redes sociais"][i]}><input value={form[k] || ""} onChange={e=>setForm({...form,[k]:e.target.value})}/></Field>)}
      <Field label="Segmento"><select value={form.segment || segments[0]} onChange={e=>setForm({...form,segment:e.target.value})}>{segments.map(s=><option key={s}>{s}</option>)}</select></Field>
      <label className="check"><input type="checkbox" checked={!!form.websiteKnown} onChange={e=>setForm({...form,websiteKnown:e.target.checked})}/> Site verificado manualmente</label>
      <button className="primary" onClick={async()=>{if(await run("lead.create",{...form,segment:form.segment || segments[0]},"Lead cadastrado."))close()}}>Cadastrar</button></div></Modal>}
    {(modal?.type==="import"||modal?.type==="editor")&&<Modal title={modal.type==="import"?"Importar código":"Editar projeto"} subtitle="Arquivos HTML, CSS e JavaScript · até 2 MB" onClose={close} wide><div className="modal-body">
      {modal.type==="import"&&<Field label="Empresa associada"><select value={form.leadId || ""} onChange={e=>setForm({...form,leadId:e.target.value})}><option value="">Selecione um lead</option>{data?.leads.map((l:any)=><option value={l.id} key={l.id}>{l.name}</option>)}</select></Field>}
      <div className="editor-layout"><div className="file-list">{Object.keys(files).map(n=><button className={n===fileName?"selected":""} key={n} onClick={()=>setFileName(n)}><FileCode2 size={15}/>{n}</button>)}
      <button onClick={()=>{const n=window.prompt("Nome do arquivo, por exemplo styles.css");if(n&&!files[n]){setFiles({...files,[n]:""});setFileName(n)}}}><Plus size={15}/> Arquivo</button>
      {fileName!=="index.html"&&<button onClick={()=>{const f={...files};delete f[fileName];setFiles(f);setFileName("index.html")}}><Trash2 size={15}/> Excluir</button>}</div>
      <Editor value={files[fileName] || ""} height="300px" onChange={v=>setFiles(f=>({...f,[fileName]:v}))}/></div>
      <div className="actions"><label className="secondary upload"><Upload size={15}/> Enviar ZIP<input type="file" accept=".zip" onChange={e=>zipFile(e.target.files?.[0])}/></label>
      <button className="secondary" onClick={()=>{try{validateFiles(files);setModal({type:"preview",obj:modal.obj,back:modal.type})}catch(e:any){setError(e.message)}}}><Monitor size={16}/> Pré-visualizar</button>
      <button className="primary" disabled={busy} onClick={async()=>{const r=modal.type==="editor"?await run("project.save",{id:modal.obj,files},"Projeto salvo."):await run("project.create",{leadId:form.leadId,files},"Projeto criado.");if(r){close();go("projects")}}}><Save size={16}/> Salvar</button></div>
      {modal.type==="editor"&&<div className="actions"><button className="secondary" onClick={async()=>{const r=await run("project.versions",{id:modal.obj},"",false);if(r){setVersions(r);setModal({type:"versions",obj:modal.obj})}}}>Versões</button>
      <button className="secondary" onClick={()=>open("publish",modal.obj)}><Globe2 size={16}/> Publicar no Render</button>
      <button className="secondary" onClick={()=>run("project.duplicate",{id:modal.obj},"Projeto duplicado.")}>Duplicar</button>
      <button className="danger" onClick={()=>open("deleteProject",modal.obj)}>Excluir</button></div>}</div></Modal>}
    {modal?.type==="preview"&&<Modal title="Pré-visualização" onClose={close} wide><div className="modal-body"><div className="actions">
      {[["desktop",Monitor],["tablet",Tablet],["mobile",Smartphone]].map(([d,I]:any)=><button key={d} className={device===d?"primary":"secondary"} onClick={()=>setDevice(d)}><I size={16}/></button>)}
      <button className="secondary" onClick={()=>setFull(!full)}><Maximize2 size={16}/></button></div>
      <div className={"preview-wrap "+(full?"expanded":"")}><iframe title="Site isolado" sandbox="allow-scripts" style={{width:device==="mobile"?375:device==="tablet"?768:"100%"}} srcDoc={previewHTML(files)}/>{full&&<button className="primary" onClick={()=>setFull(false)}>Fechar tela cheia</button>}</div></div></Modal>}
    {modal?.type==="integration"&&<Modal title="Configurar integração" subtitle="As credenciais são criptografadas no servidor." onClose={close}><div className="modal-body">
      <Field label="Provedor"><input value={modal.obj} readOnly/></Field><Field label="Chave de API ou token"><input type="password" value={form.key || ""} onChange={e=>setForm({...form,key:e.target.value})}/></Field>
      {modal.obj==="github"&&<Field label="Repositório dedicado (organização/nome)"><input value={form.repo || ""} onChange={e=>setForm({...form,repo:e.target.value})}/></Field>}
      <div className="actions"><button className="primary" disabled={busy} onClick={async()=>{if(await run("integration.connect",{...form,kind:modal.obj},"Integração conectada."))close()}}>Validar e conectar</button>
      <button className="danger" onClick={async()=>{if(await run("integration.disconnect",{kind:modal.obj},"Integração desconectada."))close()}}>Desconectar</button></div></div></Modal>}
    {modal?.type==="publish"&&<Modal title="Autorizar publicação" subtitle="O site será enviado ao repositório conectado e um serviço será criado no Render." onClose={close}><div className="modal-body"><p>Confirme que revisou o conteúdo e autoriza a publicação pública como demonstração não oficial.</p><button className="primary" disabled={busy} onClick={async()=>{if(await run("deploy.publish",{id:modal.obj,authorized:true},"Deploy solicitado."))close()}}>Autorizar e publicar</button></div></Modal>}
    {modal?.type==="deployment"&&<Modal title="Publicação no Render" onClose={close}><div className="modal-body">
      <p>Status atual · {data?.deployments.find((d:any)=>d.id===modal.obj)?.status}</p>
      <div className="actions"><button className="secondary" onClick={()=>run("deploy.status",{id:modal.obj},"Status atualizado.")}><RefreshCw size={16}/> Consultar status</button>
      <button className="secondary" onClick={async()=>{const r=await run("deploy.logs",{id:modal.obj},"",false);if(r)setLogs(Array.isArray(r)?r:[r])}}>Ver logs</button>
      <button className="danger" onClick={()=>setModal({type:"deleteDeploy",obj:modal.obj})}>Excluir publicação</button></div>
      {data?.deployments.find((d:any)=>d.id===modal.obj)?.url&&<a href={data.deployments.find((d:any)=>d.id===modal.obj).url} target="_blank" rel="noreferrer">Abrir site publicado</a>}
      {!!logs.length&&<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(logs,null,2)}</pre>}</div></Modal>}
    {modal?.type==="deleteDeploy"&&<Modal title="Excluir serviço no Render?" onClose={close}><div className="modal-body"><p>O serviço público será removido.</p><button className="danger" onClick={async()=>{if(await run("deploy.delete",{id:modal.obj},"Publicação excluída."))close()}}>Confirmar exclusão</button></div></Modal>}
    {modal?.type==="versions"&&<Modal title="Histórico de versões" onClose={close}><div className="modal-body">{versions.map(v=><div className="list-row" key={v.id}><span>{new Date(v.createdAt).toLocaleString("pt-BR")}</span><button className="secondary" onClick={async()=>{if(await run("project.restore",{id:modal.obj,versionId:v.id},"Versão restaurada.")){setFiles(v.files);setFileName("index.html");setModal({type:"editor",obj:modal.obj})}}}>Restaurar</button></div>)}</div></Modal>}
    {modal?.type==="deleteProject"&&<Modal title="Excluir projeto?" onClose={close}><div className="modal-body"><button className="danger" onClick={async()=>{if(await run("project.delete",{id:modal.obj},"Projeto excluído."))close()}}>Confirmar exclusão</button></div></Modal>}
    {modal?.type==="deleteAccount"&&<Modal title="Excluir conta e dados?" onClose={close}><div className="modal-body"><button className="danger" onClick={async()=>{if(await run("account.delete",{},"Conta excluída.",false)){close();await refresh();go("overview")}}}>Confirmar exclusão</button></div></Modal>}
    {modal?.type==="message"&&<Modal title="Mensagem comercial" subtitle="Revise a mensagem antes de enviá-la manualmente." onClose={close}><div className="modal-body"><textarea className="prompt-area" value={form.message || ""} onChange={e=>setForm({...form,message:e.target.value})}/><button className="primary" onClick={()=>copy(form.message)}><Copy size={16}/> Copiar mensagem</button></div></Modal>}
    {error&&modal&&<div className="modal-error" role="alert">{error}</div>}
    </div>;
}
function LayersMark(){return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>}
