import { createMiddleware } from "@tanstack/react-start";
import { getMongoAuthUser } from "@/lib/mongo-auth.server";
import { withMongoConnection } from "@/lib/mongodb.server";

export const requireMongoAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const uri = process.env["MONGODB_URI"];
  if (!uri) throw new Error("MongoDB is not configured");
  const databaseName = process.env["MONGODB_DB_NAME"] ?? "bazar_share";

  // The sign-in check and the handler share one database connection.
  return withMongoConnection(uri, async () => {
    const mongoUser = await getMongoAuthUser(uri, databaseName);
    if (!mongoUser) throw new Error("Not signed in");

    return next({
      context: {
        mongoUser,
        mongoUri: uri,
        mongoDatabaseName: databaseName,
      },
    });
  });
});
