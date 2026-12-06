import { MongoClient, type ClientSession, type Db } from "mongodb";

const clientOptions = {
  maxPoolSize: 1,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 5_000,
  maxIdleTimeMS: 20_000,
};

async function withMongoClient<T>(uri: string, operation: (client: MongoClient) => Promise<T>): Promise<T> {
  if (!uri.trim()) throw new Error("MongoDB connection string is required");

  const client = new MongoClient(uri, clientOptions);
  try {
    await client.connect();
    return await operation(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}

/**
 * Runs one operation with a short-lived MongoDB connection. The hosting
 * runtime cannot reuse database sockets between requests.
 */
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
