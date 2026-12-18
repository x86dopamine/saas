import { randomUUID } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";

type Row = Record<string, any>;
type Driver = { query: (sql: string, args?: any[]) => Promise<Row[]> };
const globalDb = globalThis as unknown as { prospectDb?: Promise<Driver> };
export const id = () => randomUUID();
export const now = () => new Date().toISOString();
async function connect(): Promise<Driver> {
  let driver: Driver;
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    driver = { query: async (sql, args = []) => {
      let n = 0;
      return (await pool.query(sql.replace(/\?/g, () => "$" + (++n)), args)).rows;
    } };
  } else {
    const dir = path.join(process.cwd(), "data");
    mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, "prospectweb.sqlite"));
    db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
    driver = { query: async (sql, args = []) => db.prepare(sql).all(...args) as Row[] };
  }
  const sql = readFileSync(path.join(process.cwd(), "migrations/001_initial.sql"), "utf8");
  for (const statement of sql.split(";").map(s => s.trim()).filter(Boolean)) await driver.query(statement);
  return driver;
}
export async function query(sql: string, args: any[] = []) {
  globalDb.prospectDb ??= connect();
  return (await globalDb.prospectDb).query(sql, args);
}
const tables = new Set(["leads","lead_scores","search_jobs","prompts","projects","project_files","project_versions","deployments","integrations","crm_activities","subscriptions","notifications","audit_logs"]);
function table(t: string) { if (!tables.has(t)) throw new Error("Tabela inválida"); return t; }
export async function list(t: string, ws: string) {
  const rows = await query("SELECT * FROM " + table(t) + " WHERE workspace_id=? ORDER BY created_at DESC", [ws]);
  return rows.map(r => ({ ...JSON.parse(r.data), id: r.id, createdAt: r.created_at, updatedAt: r.updated_at }));
}
export async function get(t: string, ws: string, key: string) {
  const [r] = await query("SELECT * FROM " + table(t) + " WHERE workspace_id=? AND id=?", [ws,key]);
  return r ? { ...JSON.parse(r.data), id: r.id, createdAt: r.created_at, updatedAt: r.updated_at } : null;
}
export async function insert(t: string, ws: string, data: Row, source?: string) {
  const key = id(), stamp = now();
  const cols = source !== undefined ? ",source_id" : "";
  const extra = source !== undefined ? ",?" : "";
  await query("INSERT INTO " + table(t) + " (id,workspace_id,data,created_at,updated_at" + cols + ") VALUES (?,?,?,?,?" + extra + ")", [key,ws,JSON.stringify(data),stamp,stamp,...(source !== undefined ? [source] : [])]);
  return { ...data, id: key, createdAt: stamp, updatedAt: stamp };
}
export async function update(t: string, ws: string, key: string, data: Row) {
  const old = await get(t,ws,key);
  if (!old) throw new Error("Registro não encontrado");
  const merged = { ...old, ...data }; delete merged.id; delete merged.createdAt; delete merged.updatedAt;
  await query("UPDATE " + table(t) + " SET data=?,updated_at=? WHERE workspace_id=? AND id=?", [JSON.stringify(merged),now(),ws,key]);
  return get(t,ws,key);
}
export async function remove(t: string, ws: string, key: string) {
  await query("DELETE FROM " + table(t) + " WHERE workspace_id=? AND id=?", [ws,key]);
}
export async function audit(ws: string, action: string) { await insert("audit_logs",ws,{ action }); }
