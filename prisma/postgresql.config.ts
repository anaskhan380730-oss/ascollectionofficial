import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'postgresql/schema.prisma',
  migrations: { path: 'postgresql/migrations' },
  datasource: { url: env('POSTGRES_DATABASE_URL') },
});
