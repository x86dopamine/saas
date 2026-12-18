import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hash, session, token, createUser } from "@/lib/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest,ctx:{params:Promise<{path:string[]}>}) {
  const {path}=await ctx.params, base=process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || req.nextUrl.origin;
  const fail=()=>NextResponse.redirect(base+"/?authError=1");
  try {
    if (path[0]==="auth-link") {
      const kind=req.nextUrl.searchParams.get("kind"), raw=req.nextUrl.searchParams.get("token") || "";
      if (kind==="reset") return NextResponse.redirect(base+"/?reset="+encodeURIComponent(raw));
      const [t]=await query("SELECT * FROM auth_tokens WHERE id=? AND kind=? AND expires_at>?",[hash(raw),"verify",new Date().toISOString()]);
      if (!t) return fail();
      await query("UPDATE users SET verified=1 WHERE id=?",[t.user_id]);
      await query("DELETE FROM auth_tokens WHERE id=?",[hash(raw)]);
      return NextResponse.redirect(base+"/?verified=1");
    }
    if (path[0]==="google") {
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return fail();
      const redirect=base+"/api/google/callback";
      if (path[1]!=="callback") {
        const state=token(), url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
        url.search=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:redirect,response_type:"code",scope:"openid email profile",state}).toString();
        const res=NextResponse.redirect(url); res.cookies.set("pw_oauth",state,{httpOnly:true,sameSite:"lax",secure:base.startsWith("https:"),maxAge:600,path:"/"}); return res;
      }
      const state=req.nextUrl.searchParams.get("state");
      if (!state || state!==req.cookies.get("pw_oauth")?.value) return fail();
      const tr=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:req.nextUrl.searchParams.get("code") || "",client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:redirect,grant_type:"authorization_code"})});
      if (!tr.ok) return fail();
      const tok=await tr.json();
      const pr=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+tok.access_token}});
      if (!pr.ok) return fail();
      const profile=await pr.json(); if (!profile.email_verified || !profile.email) return fail();
      const email=String(profile.email).toLowerCase();
      let [u]=await query("SELECT * FROM users WHERE email=?",[email]);
      if (!u) { const {uid}=await createUser(email,String(profile.name || email).slice(0,100),null,1); u={id:uid}; }
      else await query("UPDATE users SET verified=1 WHERE id=?",[u.id]);
      const res=NextResponse.redirect(base);
      res.cookies.set("pw_session",await session(u.id),{httpOnly:true,sameSite:"lax",secure:base.startsWith("https:"),path:"/",maxAge:604800});
      res.cookies.delete("pw_oauth"); return res;
    }
    return NextResponse.json({error:"Rota não encontrada."},{status:404});
  } catch { return fail(); }
}
