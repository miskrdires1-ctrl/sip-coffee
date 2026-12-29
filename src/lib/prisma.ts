import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { cache } from "react";

function buildPrisma() {
  // The Neon serverless driver works over HTTP/WebSocket on both Node.js and Cloudflare Workers,
  // so the same query path runs locally and on the edge. A client is created per request
  // (React cache) because Workers must not share pooled connections between requests.
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  const base = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  // Neon suspends idle computes; the first connection after a pause can fail with
  // P1001/P1002/P1017. Retry those transient connection errors once or twice so the
  // first visitor after an idle period doesn't see an error page.
  const isTransient = (e: unknown): boolean => {
    if (e instanceof Prisma.PrismaClientKnownRequestError) return ["P1001", "P1002", "P1017"].includes(e.code);
    if (e instanceof Prisma.PrismaClientInitializationError) return ["P1001", "P1002", "P1017"].includes(e.errorCode ?? "");
    return false;
  };

  return base.$extends({
    query: {
      async $allOperations({ args, query }) {
        const delays = [600, 1200];
        for (let attempt = 0; ; attempt++) {
          try {
            return await query(args);
          } catch (e) {
            if (attempt >= delays.length || !isTransient(e)) throw e;
            await new Promise((r) => setTimeout(r, delays[attempt]));
          }
        }
      },
    },
  });
}

type ExtendedPrisma = ReturnType<typeof buildPrisma>;

export const getPrisma = cache(buildPrisma);

// Call sites keep using `prisma.model.method(...)`; the proxy resolves the request-scoped client
// lazily and binds top-level functions ($transaction, $queryRaw) to it so `this` stays correct.
export const prisma: ExtendedPrisma = new Proxy({} as ExtendedPrisma, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client as object, prop, client);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(client) : value;
  },
});
