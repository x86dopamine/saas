import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { query, id, now } from "./db";
import { seedDemo } from "./seed";
export const token = () => randomBytes(32).toString("base64url");
export const hash = (s:string) => createHash("sha256").update(s).digest("hex");
export function passwordHash(s:string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(s,salt,64).toString("hex");
}
export function checkPassword(s:string, stored:string) {
  try {
    const [salt,key] = stored.split(":");
    return timingSafeEqual(Buffer.from(key,"hex"),scryptSync(s,salt,64));
  } catch { return false; }
}
export async function session(userId:string) {
  const raw = token();
  await query("INSERT INTO sessions (id,user_id,expires_at) VALUES (?,?,?)",[hash(raw),userId,new Date(Date.now()+7*86400000).toISOString()]);
  return raw;
}
export async function identity(raw?:string) {
  if (!raw) return null;
  const [user] = await query("SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.id=? AND sessions.expires_at>?",[hash(raw),now()]);
  if (!user) return null;
  const [member] = await query("SELECT * FROM workspace_members WHERE user_id=? ORDER BY id LIMIT 1",[user.id]);
  if (!member) return null;
  return {id:user.id,name:user.name,email:user.email,role:user.role,workspace:member.workspace_id,memberRole:member.role,demo:user.role==="demo"};
}
export async function createUser(email:string,name:string,password:string|null,verified=0,role="user") {
  const uid=id(), ws=id();
  await query("INSERT INTO users (id,email,name,password,verified,role,created_at) VALUES (?,?,?,?,?,?,?)",[uid,email,name,password,verified,role,now()]);
  await query("INSERT INTO workspaces (id,name,created_at) VALUES (?,?,?)",[ws,role==="demo" ? "Workspace de demonstração" : "Workspace de " + name,now()]);
  await query("INSERT INTO workspace_members (id,workspace_id,user_id,role) VALUES (?,?,?,?)",[id(),ws,uid,"owner"]);
  return {uid,ws};
}
export async function demoSession() {
  const {uid,ws} = await createUser(id()+"@demo.invalid","Demonstração",null,1,"demo");
  await seedDemo(ws);
  return session(uid);
}
export async function issueToken(uid:string, kind:string) {
  const raw=token();
  await query("INSERT INTO auth_tokens (id,user_id,kind,expires_at) VALUES (?,?,?,?)",[hash(raw),uid,kind,new Date(Date.now()+3600000).toISOString()]);
  return raw;
}
