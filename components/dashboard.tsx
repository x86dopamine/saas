"use client";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, BarChart3, CheckCircle2, ChevronDown, Globe2, MousePointer2, Search, Sparkles, Target, UsersRound } from "lucide-react";
import { stages } from "@/lib/domain";
export const colors=["#7265e8","#42a58c","#e6a254","#8391ac","#c16b92"];
export const stageClass=(s:string)=>s==="Venda concluída"||s==="Site publicado"?"green":s==="Em negociação"||s==="Proposta enviada"?"amber":s==="Lead perdido"?"red":s==="Lead encontrado"?"gray":"purple";
export function CompanyIcon({name,index=0}:{name:string;index?:number}) {
  return <span className={"company-icon tone-"+(index%6)}>{name.split(" ").filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase()}</span>;
}
function Sparkline({index}:{index:number}) {
  const lines=[
    "M1 30 C9 29 10 23 18 24 S29 30 36 20 S46 23 53 16 S64 19 72 9 S82 13 92 3",
    "M1 28 C9 27 12 31 20 23 S29 22 36 24 S47 15 55 18 S67 10 74 12 S85 6 92 5",
    "M1 30 C10 29 11 21 20 23 S30 29 38 21 S48 23 55 16 S66 18 74 12 S85 13 92 6",
    "M1 27 C9 27 14 23 21 25 S30 16 38 20 S47 23 55 15 S64 18 73 10 S82 11 92 4"
  ];
  const c=["#7668e9","#39a38a","#6091e4","#d3954c"][index];
  return <svg className="spark" viewBox="0 0 94 36" aria-hidden><defs><linearGradient id={"spark"+index} x1="0" y1="0" x2="0" y2="1"><stop stopColor={c} stopOpacity=".19"/><stop offset="1" stopColor={c} stopOpacity="0"/></linearGradient></defs><path d={lines[index]+" L92 36 L1 36 Z"} fill={"url(#spark"+index+")"}/><path d={lines[index]} stroke={c} strokeWidth="2" fill="none" strokeLinecap="round"/></svg>;
}
function smooth(points:number[][]) {
  if (!points.length) return "";
  let d="M"+points[0].join(",");
  for(let i=1;i<points.length;i++){const [x0,y0]=points[i-1], [x,y]=points[i], m=(x0+x)/2; d+=" C"+[m,y0,m,y,x,y].join(",");}
  return d;
}
function Evolution({leads}:{leads:any[]}) {
  const [months,setMonths]=useState(6);
  const data=useMemo(()=>Array.from({length:months},(_,i)=>{
    const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-(months-1-i));
    const match=leads.filter(l=>{const t=new Date(l.createdAt);return t.getMonth()===d.getMonth()&&t.getFullYear()===d.getFullYear();});
    return {label:new Intl.DateTimeFormat("pt-BR",{month:"short"}).format(d).replace(".",""),all:match.length,qualified:match.filter(l=>l.score>=65).length};
  }),[leads,months]);
  const max=Math.max(5,Math.ceil(Math.max(...data.map(d=>d.all),1)/5)*5);
  const pts=(key:"all"|"qualified")=>data.map((d,i)=>[42+i*550/(months-1),172-d[key]/max*144]);
  const a=pts("all"), q=pts("qualified"), line=smooth(a);
  return <section className="panel evolution"><div className="panel-head"><div><h2>Evolução da prospecção</h2><p>Leads encontrados e qualificados ao longo do tempo</p></div>
    <label className="select-wrap"><select value={months} onChange={e=>setMonths(Number(e.target.value))}><option value={6}>Últimos 6 meses</option><option value={12}>Últimos 12 meses</option><option value={3}>Últimos 3 meses</option></select><ChevronDown size={14}/></label></div>
    <div className="chart-legend"><span><i style={{background:"#7163e8"}}/>Encontrados</span><span><i style={{background:"#42a58c"}}/>Qualificados</span></div>
    <svg className="chart" viewBox="0 0 610 205" role="img" aria-label="Gráfico mensal de leads encontrados e qualificados">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#7567e9" stopOpacity=".24"/><stop offset="1" stopColor="#7567e9" stopOpacity=".015"/></linearGradient></defs>
      {Array.from({length:5},(_,i)=>{const y=28+i*36;return <g key={i}><line x1="42" x2="592" y1={y} y2={y} className="gridline"/><text x="30" y={y+4} textAnchor="end">{Math.round(max*(4-i)/4)}</text></g>})}
      <path d={line+" L592 172 L42 172 Z"} fill="url(#area)"/><path d={line} fill="none" stroke="#7163e8" strokeWidth="3" strokeLinecap="round"/>
      <path d={smooth(q)} fill="none" stroke="#42a58c" strokeWidth="2.5" strokeLinecap="round"/>
      {a.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="3.8" fill="#7163e8" stroke="var(--panel)" strokeWidth="2"/><text x={x} y="198" textAnchor="middle">{data[i].label}</text></g>)}
    </svg></section>;
}
function Funnel({leads}:{leads:any[]}) {
  const values=[
    leads.filter(l=>stages.indexOf(l.stage)<2).length,
    leads.filter(l=>stages.indexOf(l.stage)>=2&&stages.indexOf(l.stage)<=4).length,
    leads.filter(l=>stages.indexOf(l.stage)>=5&&stages.indexOf(l.stage)<=7).length,
    leads.filter(l=>l.stage==="Venda concluída").length,
    leads.filter(l=>l.stage==="Lead perdido").length
  ];
  const labels=["Qualificação","Sites e prompts","Negociação","Conquistados","Perdidos"];
  let offset=0;
  const palette=["#7566e8","#9b90f0","#55b19b","#e5a25a","#a6afc2"];
  return <section className="panel funnel"><div className="panel-head"><div><h2>Distribuição do funil</h2><p>Leads por etapa atual</p></div><span className="subtle-icon"><BarChart3 size={18}/></span></div>
    <div className="funnel-body"><div className="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="var(--line)" strokeWidth="13"/>
      {values.map((v,i)=>{const length=leads.length?v/leads.length*289:0; const o=offset;offset+=length;return length>0?<circle key={i} cx="60" cy="60" r="46" fill="none" stroke={palette[i]} strokeWidth="13" strokeDasharray={Math.max(0,length-3)+" 289"} strokeDashoffset={-o} transform="rotate(-90 60 60)"/>:null})}</svg><div><strong>{leads.length}</strong><small>Leads</small></div></div>
    <div className="funnel-list">{labels.map((l,i)=><div key={l}><span><i style={{background:palette[i]}}/>{l}</span><b>{values[i]}</b></div>)}</div></div></section>;
}
export function LeadTable({leads,onLead,all=false,onAll}:{leads:any[];onLead:(l:any)=>void;all?:boolean;onAll?:()=>void}) {
  return <section className="panel table-panel"><div className="table-heading"><div><h2>{all?"Lista de leads":"Leads recentes"}</h2><p>{all?"Empresas no seu workspace":"Últimas oportunidades adicionadas ao workspace"}</p></div>
    {!all&&<button className="text-button" onClick={onAll}>Ver todos <ArrowRight size={16}/></button>}</div>
    <div className="table-scroll"><table><thead><tr><th>Empresa</th><th>Localização</th><th>Lead Score</th><th>Etapa</th><th></th></tr></thead>
    <tbody>{(all?leads:leads.slice(0,5)).map((l,i)=><tr key={l.id} onClick={()=>onLead(l)} tabIndex={0} onKeyDown={e=>{if(e.key==="Enter")onLead(l)}}>
      <td><div className="company"><CompanyIcon name={l.name} index={i}/><div><strong>{l.name}</strong><small>{l.segment}</small></div></div></td>
      <td className="location">{l.city || "—"}{l.state?", "+l.state:""}</td>
      <td><div className="score"><span className="score-track"><i style={{width:l.score+"%",background:l.score>=65?"#38a487":l.score>=35?"#d79b4c":"#a0aab9"}}/></span><b>{l.score}</b></div></td>
      <td><span className={"badge "+stageClass(l.stage)}><i/>{l.stage}</span></td><td><button className="row-action" aria-label={"Abrir "+l.name} onClick={e=>{e.stopPropagation();onLead(l)}}><ArrowRight size={17}/></button></td>
    </tr>)}</tbody></table>{!leads.length&&<div className="empty">Nenhum lead encontrado. Inicie uma prospecção ou cadastre uma empresa.</div>}</div></section>;
}
export function Dashboard({data,onSearch,onLead,onAll}:{data:any;onSearch:()=>void;onLead:(l:any)=>void;onAll:()=>void}) {
  const leads=data.leads || [], qualified=leads.filter((l:any)=>l.score>=65).length;
  const published=leads.filter((l:any)=>stages.indexOf(l.stage)>=4&&l.stage!=="Lead perdido").length;
  const won=leads.filter((l:any)=>l.stage==="Venda concluída").length;
  const metrics=[
    {label:"Leads encontrados",value:leads.length,icon:UsersRound,sub:"Total no workspace",tone:"violet"},
    {label:"Leads qualificados",value:qualified,icon:Target,sub:"Alta oportunidade",tone:"mint"},
    {label:"Sites publicados",value:published,icon:Globe2,sub:"Demonstrações online",tone:"blue"},
    {label:"Taxa de conversão",value:(leads.length?won/leads.length*100:0).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%",icon:MousePointer2,sub:"Vendas sobre leads",tone:"orange"}
  ];
  return <><div className="page-heading"><div><h1>Visão geral</h1><p>Acompanhe os resultados da sua operação de prospecção.</p></div><button className="primary" onClick={onSearch}><Search size={17}/> Nova prospecção</button></div>
    <div className="metrics">{metrics.map((m,i)=><div className="metric" key={m.label}><div className="metric-top"><span className={"metric-icon "+m.tone}><m.icon size={20} strokeWidth={1.9}/></span><Sparkline index={i}/></div><div className="metric-label">{m.label}</div><strong className="metric-value">{m.value}</strong><div className="metric-sub">{m.sub}</div></div>)}</div>
    <div className="charts"><Evolution leads={leads}/><Funnel leads={leads}/></div>
    <LeadTable leads={leads} onLead={onLead} onAll={onAll}/></>;
}
