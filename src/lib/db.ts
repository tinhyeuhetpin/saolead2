import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrl } from "./db-config";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const databaseUrl = resolveDatabaseUrl(process.env);
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(databaseUrl ? { datasourceUrl: databaseUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

globalForPrisma.prisma = db;
