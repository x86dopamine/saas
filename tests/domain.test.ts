import { describe, expect, it } from "vitest";
import { scoreLead, makePrompt, validateFiles } from "../lib/domain";
describe("qualificação",()=>{
  it("distingue ausência verificada de informação desconhecida",()=>{
    expect(scoreLead({websiteKnown:false}).score).toBe(15);
    expect(scoreLead({websiteKnown:true}).score).toBe(60);
  });
  it("limita a pontuação e explica os critérios",()=>{
    const s=scoreLead({websiteKnown:true,phone:"123",rating:4.5,reviewCount:30,address:"Rua"});
    expect(s.score).toBe(100);expect(s.opportunity).toBe("Alta");expect(s.reasons.length).toBeGreaterThan(0);
  });
  it("gera prompt sem inventar telefone",()=>{
    const p=makePrompt({name:"Café",segment:"Restaurantes",city:"Fortaleza"});
    expect(p).toContain("Café");expect(p).toContain("sem inventar número");expect(p).toContain("noindex");
  });
});
describe("arquivos",()=>{
  it("rejeita caminhos relativos perigosos e projetos sem entrada",()=>{
    expect(()=>validateFiles({"index.html":"ok","../x.js":"bad"})).toThrow();
    expect(()=>validateFiles({"style.css":"x"})).toThrow();
    expect(validateFiles({"index.html":"<h1>Olá</h1>"})).toHaveProperty("index.html");
  });
});
