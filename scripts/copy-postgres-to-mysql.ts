import 'dotenv/config';
import { PrismaClient as PostgresClient } from '../generated/postgresql/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient as MysqlClient } from '../generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const postgresUrl = process.env.POSTGRES_DATABASE_URL;
const mysqlUrl = process.env.MYSQL_DATABASE_URL;
if (!postgresUrl || !mysqlUrl) {
  throw new Error('Set POSTGRES_DATABASE_URL (source) and MYSQL_DATABASE_URL (new target) in the private .env before copying.');
}
if (!postgresUrl.startsWith('postgres://') && !postgresUrl.startsWith('postgresql://')) {
  throw new Error('POSTGRES_DATABASE_URL must use postgresql:// or postgres://.');
}

const mysqlConnection = new URL(mysqlUrl);
if (mysqlConnection.protocol !== 'mysql:') throw new Error('MYSQL_DATABASE_URL must use mysql://.');

const source = new PostgresClient({ adapter: new PrismaPg({ connectionString: postgresUrl }) });
const destination = new MysqlClient({
  adapter: new PrismaMariaDb({
    host: mysqlConnection.hostname,
    port: Number(mysqlConnection.port || 3306),
    user: decodeURIComponent(mysqlConnection.username),
    password: decodeURIComponent(mysqlConnection.password),
    database: decodeURIComponent(mysqlConnection.pathname.replace(/^\//, '')),
    connectionLimit: 3,
    connectTimeout: 5_000,
    acquireTimeout: 10_000,
  }),
});

type ModelDelegate = {
  findMany: () => Promise<unknown[]>;
  count: () => Promise<number>;
  createMany: (args: { data: Record<string, unknown>[]; skipDuplicates: boolean }) => Promise<{ count: number }>;
};

const copyOrder = [
  'category', 'adminUser', 'storeSettings', 'customer', 'customerAuthRateLimit', 'siteSection',
  'promotion', 'product', 'variant', 'customerPasswordResetToken', 'order', 'bankTransferProof',
  'orderItem', 'storeReel', 'suspect', 'canceledOrder', 'notificationLog', 'review',
] as const;

const caseInsensitiveUniqueFields: Record<string, string[][]> = {
  category: [['name'], ['slug']],
  adminUser: [['email']],
  customer: [['email']],
  product: [['slug'], ['sku']],
  variant: [['sku']],
  order: [['number'], ['idempotencyKey'], ['proofUploadTokenHash'], ['providerReference'], ['checkoutSessionKey']],
  bankTransferProof: [['orderId']],
  customerPasswordResetToken: [['tokenHash']],
  customerAuthRateLimit: [['key']],
  siteSection: [['key']],
  promotion: [['code']],
  suspect: [['sessionKey'], ['orderId']],
  canceledOrder: [['orderId']],
  notificationLog: [['kind', 'channel', 'referenceId']],
};

function normalize(value: unknown): unknown {
  if (value instanceof Date || Buffer.isBuffer(value) || value instanceof Uint8Array) return value;
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    if (typeof (value as { toNumber?: unknown }).toNumber === 'function') return (value as { toNumber: () => number }).toNumber();
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  }
  return value;
}

function assertNoCaseCollisions(modelName: string, rows: Record<string, unknown>[]) {
  for (const fields of [["id"], ...(caseInsensitiveUniqueFields[modelName] || [])]) {
    const seen = new Set<string>();
    for (const row of rows) {
      const value = fields.map(field => row[field]).join('\u0000');
      if (fields.some(field => row[field] == null)) continue;
      const folded = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('en-US');
      if (seen.has(folded)) throw new Error(`${modelName} contains values that collide under MySQL's default case-insensitive collation (${fields.join(', ')}). Resolve those duplicates before copying.`);
      seen.add(folded);
    }
  }
};

async function main() {
  await source.$connect();
  await destination.$connect();
  const sourceModels = source as unknown as Record<(typeof copyOrder)[number], ModelDelegate>;
  const destinationModels = destination as unknown as Record<(typeof copyOrder)[number], ModelDelegate>;
  const resume = process.argv.includes('--resume');

  const sourceRows = new Map<string, Record<string, unknown>[]>();
  for (const modelName of copyOrder) {
    const rows = (await sourceModels[modelName].findMany()).map(row => normalize(row) as Record<string, unknown>);
    assertNoCaseCollisions(modelName, rows);
    sourceRows.set(modelName, rows);
  }

  const targetCounts = new Map<string, number>();
  for (const modelName of copyOrder) targetCounts.set(modelName, await destinationModels[modelName].count());
  const hasExistingRows = [...targetCounts.values()].some(count => count > 0);
  if (hasExistingRows && !resume) {
    throw new Error('The MySQL target already contains records. Nothing was copied. Use an empty target database or pass --resume only if this is a previous interrupted copy.');
  }

  console.log('Copy is read-only on PostgreSQL. No source rows are modified or deleted.');
  for (const modelName of copyOrder) {
    const rows = sourceRows.get(modelName)!;
    let inserted = 0;
    for (let offset = 0; offset < rows.length; offset += 50) {
      const result = await destinationModels[modelName].createMany({
        data: rows.slice(offset, offset + 50),
        skipDuplicates: resume,
      });
      inserted += result.count;
    }
    const finalCount = await destinationModels[modelName].count();
    if (finalCount !== rows.length) {
      throw new Error(`${modelName} count mismatch after copy (source ${rows.length}, target ${finalCount}). Stop and inspect the target before retrying.`);
    }
    console.log(`${modelName}: ${inserted} copied; verified ${finalCount} rows`);
  }
  console.log('All model row counts match. PostgreSQL remains unchanged.');
}

main()
  .catch(() => {
    console.error('Copy failed. PostgreSQL remains unchanged; the MySQL target may be partial. Fix the issue and resume with --resume.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([source.$disconnect(), destination.$disconnect()]);
  });
