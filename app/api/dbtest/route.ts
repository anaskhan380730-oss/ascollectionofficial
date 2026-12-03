import mariadb from "mariadb";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const u = new URL(process.env.DATABASE_URL!);
    const conn = await mariadb.createConnection({
      host: u.hostname,
      port: Number(u.port || 3306),
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: u.pathname.slice(1),
      connectTimeout: 8000,
    });
    await conn.query("SELECT 1");
    await conn.end();
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ ok: false, code: e.code, message: e.message });
  }
}