import { insert, query } from "./db";
import { scoreLead } from "./domain";
const names = [
  ["Café Aurora","Restaurantes","Fortaleza","CE"],["Studio Bella Forma","Salões de beleza","Fortaleza","CE"],
  ["Oficina Horizonte","Oficinas","Recife","PE"],["Pet Vida Clínica","Pet shops","Fortaleza","CE"],
  ["Barbearia Vila Nova","Barbearias","Natal","RN"],["Sabor do Mar","Restaurantes","Recife","PE"],
  ["Clínica Bem Estar","Clínicas","Fortaleza","CE"],["Forma Ativa","Academias","Natal","RN"],
  ["Casa Verde Imóveis","Imobiliárias","Recife","PE"],["Hotel Brisa","Hotéis","Fortaleza","CE"],
  ["Ateliê Essência","Lojas","Natal","RN"],["Oficina Ponto Certo","Oficinas","Fortaleza","CE"]
];
export async function seedDemo(ws:string) {
  for (let i=0;i<48;i++) {
    const [base,segment,city,state]=names[i%names.length];
    const name=i<12 ? base : base + " " + ["Centro","Sul","Norte"][Math.floor(i/12)-1];
    const websiteKnown=true, website=i%3===2 ? "https://example.com" : "";
    const lead:any={name,segment,city,state,websiteKnown,website,phone:"",address:"",social:i%4===0 ? "Perfil informado" : "",rating:4.1+(i%9)/10,reviewCount:25+i*7,source:"Exemplo fictício",demo:true,stage:i<4 ? "Lead encontrado" : i<12 ? "Lead qualificado" : i<20 ? "Site publicado" : i<27 ? "Em negociação" : i<32 ? "Venda concluída" : "Lead qualificado"};
    Object.assign(lead,scoreLead(lead));
    const r=await insert("leads",ws,lead,"demo-"+i);
    const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-Math.floor(i/8)); d.setDate(Math.max(1,18-(i%8)*2));
    await query("UPDATE leads SET created_at=? WHERE id=? AND workspace_id=?",[d.toISOString(),r.id,ws]);
  }
}
