export const segments = ["Restaurantes","Barbearias","Salões de beleza","Clínicas","Academias","Oficinas","Pet shops","Imobiliárias","Hotéis","Lojas","Prestadores de serviços"];
export const stages = ["Lead encontrado","Lead qualificado","Prompt gerado","Site em desenvolvimento","Site publicado","Contato realizado","Proposta enviada","Em negociação","Venda concluída","Lead perdido"];
export function scoreLead(lead: any) {
  const reasons: {label:string; points:number; type:string}[] = [];
  if (lead.websiteKnown && !lead.website) reasons.push({label:"Site não informado pela fonte",points:45,type:"verificado na fonte"});
  if (!lead.social) reasons.push({label:"Redes sociais não informadas",points:15,type:"estimativa"});
  if (lead.phone) reasons.push({label:"Contato comercial disponível",points:15,type:"verificado na fonte"});
  if (lead.rating >= 4) reasons.push({label:"Boa avaliação pública",points:10,type:"verificado na fonte"});
  if (lead.reviewCount >= 20) reasons.push({label:"Volume de avaliações relevante",points:10,type:"verificado na fonte"});
  if (lead.address) reasons.push({label:"Endereço comercial disponível",points:5,type:"verificado na fonte"});
  const score = Math.min(100,reasons.reduce((s,r)=>s+r.points,0));
  return {score, reasons, opportunity:score >= 65 ? "Alta" : score >= 35 ? "Média" : "Baixa"};
}
export function makePrompt(lead: any, provider = "ChatGPT") {
  const palettes: Record<string,string> = {
    Restaurantes:"#8B3D2B, #F5E8D3, #26352C",Barbearias:"#26313A, #C59C63, #F1ECE3",
    "Salões de beleza":"#A65B72, #F5E4E8, #49333D",Clínicas:"#176B75, #E7F5F3, #183B48"
  };
  return [
    "Crie um site demonstrativo responsivo para " + lead.name + ", do segmento " + lead.segment + ".",
    "Ferramenta de destino: " + provider + ". O resultado deve ser código pronto para publicação estática.",
    "",
    "Objetivo e público",
    "Apresente a empresa a clientes locais de " + (lead.city || "sua região") + " e facilite o contato comercial. Use linguagem clara em português brasileiro.",
    "",
    "Identidade visual",
    "Sugira uma identidade coerente com o segmento. Paleta sugerida: " + (palettes[lead.segment] || "#244B63, #E9F1F4, #23313C") + ". Use tipografia legível e imagens com licença adequada.",
    "",
    "Conteúdo e estrutura",
    "Crie início, sobre, serviços, diferenciais e contato. Inclua chamadas para ação e navegação acessível. Serviços específicos não confirmados devem ser apresentados como sugestões para revisão.",
    "Dados disponíveis: " + JSON.stringify({nome:lead.name,segmento:lead.segment,cidade:lead.city,estado:lead.state,endereco:lead.address || null,telefone:lead.phone || null,site:lead.website || null}),
    lead.phone ? "Inclua botão de WhatsApp comercial usando o telefone informado, com código do país quando aplicável. Confirme se o número aceita WhatsApp antes de publicar." : "Prepare uma chamada de contato sem inventar número de WhatsApp.",
    "",
    "Requisitos técnicos",
    "Use HTML, CSS e JavaScript puro em index.html, styles.css e script.js. Entregue o conteúdo completo de cada arquivo com seu nome. Evite dependências, credenciais e dados inventados.",
    "Inclua SEO local, título e descrição, HTML semântico, navegação por teclado, contraste adequado e carregamento eficiente.",
    "Inclua meta robots noindex, nofollow e aviso visível de demonstração não oficial. Não use depoimentos, preços ou certificações inventados."
  ].join("\n");
}
export function validateFiles(files: Record<string,string>) {
  const entries = Object.entries(files);
  if (!entries.length || entries.length > 100) throw new Error("Informe de 1 a 100 arquivos.");
  if (!files["index.html"]) throw new Error("O projeto precisa de um index.html na raiz.");
  let bytes = 0;
  for (const [name,content] of entries) {
    if (!/^[a-zA-Z0-9_./ -]+$/.test(name) || name.startsWith("/") || name.split("/").some(x=>x===".." || x==="." || !x) || !/\.(html|css|js|json|svg|txt|md)$/i.test(name)) throw new Error("Nome ou tipo de arquivo inválido: " + name);
    if (typeof content !== "string") throw new Error("Conteúdo inválido.");
    bytes += Buffer.byteLength(content);
  }
  if (bytes > 2_000_000) throw new Error("O projeto excede 2 MB.");
  return files;
}
