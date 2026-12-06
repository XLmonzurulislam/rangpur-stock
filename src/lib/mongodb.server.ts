import { AsyncLocalStorage } from "node:async_hooks";
import { MongoClient, type ClientSession, type Db } from "mongodb";

// Edge workers cannot keep database sockets between requests, so there each request opens
// one connection. Node hosts (self-hosted, local dev) keep a small pool alive instead.
const keepsConnections = !(
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers"
);

const perRequestOptions = {
  maxPoolSize: 1,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 5_000,
  maxIdleTimeMS: 20_000,
};

const pooledOptions = {
  maxPoolSize: 10,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 5_000,
  maxIdleTimeMS: 120_000,
};

type ActiveConnection = { uri: string; client: MongoClient };

/** The connection already opened for the request in progress, if any. */
const activeConnection = new AsyncLocalStorage<ActiveConnection>();

const pooled = globalThis as typeof globalThis & {
  __bazarMongo?: { uri: string; client: Promise<MongoClient> };
};

function pooledClient(uri: string): Promise<MongoClient> {
  const existing = pooled.__bazarMongo;
  if (existing?.uri === uri) return existing.client;
  if (existing) void existing.client.then((client) => client.close()).catch(() => undefined);

  const client = new MongoClient(uri, pooledOptions).connect();
  pooled.__bazarMongo = { uri, client };
  client.catch(() => {
    if (pooled.__bazarMongo?.client === client) delete pooled.__bazarMongo;
  });
  return client;
}

async function withMongoClient<T>(
  uri: string,
  operation: (client: MongoClient) => Promise<T>,
): Promise<T> {
  if (!uri.trim()) throw new Error("MongoDB connection string is required");

  // Connecting costs far more than any query here, so never connect twice for one request.
  const active = activeConnection.getStore();
  if (active?.uri === uri) return operation(active.client);

  if (keepsConnections) {
    const client = await pooledClient(uri);
    return activeConnection.run({ uri, client }, () => operation(client));
  }

  const client = new MongoClient(uri, perRequestOptions);
  try {
    await client.connect();
    return await activeConnection.run({ uri, client }, () => operation(client));
  } finally {
    // Not awaited: the response must not wait for the socket to shut down.
    void client.close().catch(() => undefined);
  }
}

/**
 * Opens one connection and shares it with every withMongoDb / withMongoTransaction call
 * made inside `operation` (sign-in check plus the handler's own queries).
 */
export async function withMongoConnection<T>(uri: string, operation: () => Promise<T>): Promise<T> {
  return withMongoClient(uri, () => operation());
}

/** Runs one operation on the request's MongoDB connection, opening it if needed. */
export async function withMongoDb<T>(
  uri: string,
  databaseName: string,
  operation: (db: Db) => Promise<T>,
): Promise<T> {
  return withMongoClient(uri, (client) => operation(client.db(databaseName)));
}

/** Runs financial writes atomically on the Atlas replica set. */
export async function withMongoTransaction<T>(
  uri: string,
  databaseName: string,
  operation: (db: Db, session: ClientSession) => Promise<T>,
): Promise<T> {
  return withMongoClient(uri, async (client) => {
    const session = client.startSession();
    let result: T | undefined;
    try {
      await session.withTransaction(
        async () => {
          result = await operation(client.db(databaseName), session);
        },
        { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
      );
      return result as T;
    } finally {
      await session.endSession();
    }
  });
}
