import { Client } from "@planetscale/database";
import { PrismaPlanetScale } from "@prisma/adapter-planetscale";
import { PrismaClient } from "@prisma/client";

const prismaClientSingleton = () => {
  const client = new Client({
    url: process.env.PLANETSCALE_DATABASE_URL || process.env.DATABASE_URL,
  });
  const adapter = new PrismaPlanetScale(client);

  return new PrismaClient({
    adapter,
    omit: {
      user: { passwordHash: true },
    },
  });
};

type OmittedPrismaClient = ReturnType<typeof prismaClientSingleton>;

declare global {
  var prisma: OmittedPrismaClient | undefined;
}

export const prisma = global.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

export const sanitizeFullTextSearch = (search: string) => {
  // remove unsupported characters for full text search
  return search.replace(/[*+\-()~@%<>!=?:]/g, "").trim();
};
