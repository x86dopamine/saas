import { NextRequest, NextResponse } from "next/server";
import { identity, demoSession, session, createUser, passwordHash, checkPassword, issueToken } from "@/lib/auth";
import { query } from "@/lib/db";
import { act, snapshot } from "@/lib/service";
import nodemailer from "nodemailer";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const buckets=new Map<string,{n:number;until:number}>();
function limited(req:NextRequest,auth=false) {
  const key=(req.headers.get("x-forwarded-for")?.split(",")[0] || "local")+(auth?":auth":":api");
  const t=Date.now(), b=buckets.get(key);
  if (!b || b.until<t) { buckets.set(key,{n:1,until:t+60000}); return false; }
  return ++b.n>(auth?15:180);
}
function cookie(res:NextResponse,value:string,req:NextRequest) {
  res.cookies.set("pw_session",value,{httpOnly:true,sameSite:"lax",secure:(process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || req.nextUrl.origin).startsWith("https:"),path:"/",maxAge:604800});
}
async function mail(to:string,kind:string,raw:string,req:NextRequest) {
  const base=process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || req.nextUrl.origin;
  const link=base+"/api/auth-link?kind="+kind+"&token="+raw;
  if (!process.env.SMTP_URL) {
    if (process.env.NODE_ENV==="production") throw new Error("Configure SMTP_URL para enviar e-mails.");
    return {developmentLink:link};
  }
  const transport=nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({from:process.env.MAIL_FROM || "ProspectWeb <noreply@localhost>",to,subject:kind==="verify"?"Confirme seu e-mail":"Recupere sua senha",text:"Acesse o link para continuar: "+link});
  return {};
}
export async function GET(req:NextRequest) {
  if (limited(req)) return NextResponse.json({error:"Muitas solicitações."},{status:429});
  try {
    let user=await identity(req.cookies.get("pw_session")?.value), raw="";
    if (!user && process.env.DEMO_MODE!=="false") { raw=await demoSession(); user=await identity(raw); }
    if (!user) return NextResponse.json({user:null});
    const res=NextResponse.json(await snapshot(user),{headers:{"Cache-Control":"no-store"}});
    if (raw) cookie(res,raw,req); return res;
  } catch (e:any) { console.error(e); return NextResponse.json({error:"Não foi possível carregar o workspace."},{status:500}); }
}
export async function POST(req:NextRequest) {
  const origin=req.headers.get("origin");
  if (origin && origin!==(process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || req.nextUrl.origin)) return NextResponse.json({error:"Origem inválida."},{status:403});
  if (limited(req)) return NextResponse.json({error:"Muitas solicitações."},{status:429});
  try {
    if (Number(req.headers.get("content-length") || 0)>4_000_000) throw new Error("Arquivo muito grande.");
    const b=await req.json();
    if (["login","register","forgot","reset"].includes(b.action)) {
      if (limited(req,true)) return NextResponse.json({error:"Tente novamente em um minuto."},{status:429});
      const email=String(b.email || "").trim().toLowerCase(), password=String(b.password || "");
      if (b.action==="register") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || password.length<10 || password.length>128 || !String(b.name || "").trim()) throw new Error("Informe nome, e-mail válido e senha de 10 a 128 caracteres.");
        if (process.env.NODE_ENV==="production" && !process.env.SMTP_URL) throw new Error("O envio de e-mails ainda não foi configurado.");
        if ((await query("SELECT id FROM users WHERE email=?",[email])).length) throw new Error("Este e-mail já está cadastrado.");
        const {uid}=await createUser(email,String(b.name).trim().slice(0,100),passwordHash(password));
        return NextResponse.json({message:"Confirme seu e-mail para entrar.",...await mail(email,"verify",await issueToken(uid,"verify"),req)});
      }
      const [u]=await query("SELECT * FROM users WHERE email=? AND role<>?",[email,"demo"]);
      if (b.action==="forgot") {
        const info=u ? await mail(email,"reset",await issueToken(u.id,"reset"),req) : {};
        return NextResponse.json({message:"Se a conta existir, enviaremos as instruções.",...info});
      }
      if (b.action==="reset") {
        const { hash }=await import("@/lib/auth");
        const [t]=await query("SELECT * FROM auth_tokens WHERE id=? AND kind=? AND expires_at>?",[hash(String(b.token || "")),"reset",new Date().toISOString()]);
        if (!t || password.length<10 || password.length>128) throw new Error("Link inválido ou senha fora dos limites.");
        await query("UPDATE users SET password=? WHERE id=?",[passwordHash(password),t.user_id]);
        await query("DELETE FROM auth_tokens WHERE user_id=?",[t.user_id]); await query("DELETE FROM sessions WHERE user_id=?",[t.user_id]);
        return NextResponse.json({message:"Senha atualizada. Entre com a nova senha."});
      }
      if (!u?.password || password.length>128 || !checkPassword(password,u.password)) throw new Error("E-mail ou senha inválidos.");
      if (!u.verified) throw new Error("Confirme seu e-mail antes de entrar.");
      const res=NextResponse.json({ok:true}); cookie(res,await session(u.id),req); return res;
    }
    const raw=req.cookies.get("pw_session")?.value, user=await identity(raw);
    if (!user) return NextResponse.json({error:"Entre na sua conta."},{status:401});
    if (b.action==="logout") {
      const {hash}=await import("@/lib/auth"); if (raw) await query("DELETE FROM sessions WHERE id=?",[hash(raw)]);
      const res=NextResponse.json({ok:true}); res.cookies.delete("pw_session"); return res;
    }
    const result=await act(user,b);
    return NextResponse.json({result:result ?? null});
  } catch(e:any) { return NextResponse.json({error:e.message || "Não foi possível concluir a operação."},{status:400}); }
}
