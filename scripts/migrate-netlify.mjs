import { readdir,readFile } from 'node:fs/promises';
import { createClient } from '@libsql/client';

const {TURSO_DATABASE_URL:url,TURSO_AUTH_TOKEN:authToken}=process.env;
if (!url || (!url.startsWith('file:') && !authToken)) {
  throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for the staging database.');
}
const db=createClient({url,authToken});
try {
  const directory=new URL('../drizzle/',import.meta.url);
  const files=(await readdir(directory)).filter(name=>/^\d+_.*\.sql$/.test(name)).sort();
  await db.execute('CREATE TABLE IF NOT EXISTS team_hub_migrations (name TEXT PRIMARY KEY)');
  for (const name of files) {
    const changes=(await readFile(new URL(name,directory),'utf8')).split('--> statement-breakpoint').map(sql=>sql.trim()).filter(Boolean);
    const transaction=await db.transaction('write');
    try {
      const previous=await transaction.execute({sql:'SELECT name FROM team_hub_migrations WHERE name=?',args:[name]});
      if (!previous.rows.length) {
        for (const sql of changes) await transaction.execute(sql);
        await transaction.execute({sql:'INSERT INTO team_hub_migrations(name) VALUES(?)',args:[name]});
      }
      await transaction.commit();
      if (!previous.rows.length) console.log('Applied '+name);
    } catch(error) {
      await transaction.rollback();
      throw error;
    } finally {
      transaction.close();
    }
  }
} finally {
  db.close();
}
