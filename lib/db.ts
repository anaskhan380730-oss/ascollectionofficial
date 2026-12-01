import { PrismaClient } from '@/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const createClient=()=>{const value=process.env.DATABASE_URL;if(!value)throw new Error('Set DATABASE_URL to the Hostinger MySQL connection before starting the app.');const url=new URL(value);if(url.protocol!=='mysql:')throw new Error('DATABASE_URL must use mysql://. PostgreSQL is retained only as the read-only source for one-time migration.');return new PrismaClient({adapter:new PrismaMariaDb({host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:decodeURIComponent(url.pathname.replace(/^\//,'')),connectionLimit:5,connectTimeout:10000,acquireTimeout:10000})})};
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
