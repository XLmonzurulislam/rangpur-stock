import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb } from "@/lib/mongodb.server";
import {
  toHolding,
  toNotification,
  toOrder,
  toProfile,
  toStock,
  toTransaction,
  toWallet,
} from "@/lib/mongo-dto.server";

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const userId = context.mongoUser.id;
      const [rows, unread] = await Promise.all([
        db
          .collection("notifications")
          .find({ user_id: userId })
          .sort({ created_at: -1 })
          .limit(30)
          .toArray(),
        db.collection("notifications").countDocuments({ user_id: userId, read: false }),
      ]);
      return { items: rows.map(toNotification), unread };
    });
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db
        .collection("notifications")
        .updateMany({ user_id: context.mongoUser.id, read: false }, { $set: { read: true } });
      return { ok: true };
    });
  });

export const getWatchlist = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const profile = await db
        .collection("profiles")
        .findOne({ id: context.mongoUser.id }, { projection: { watchlist: 1 } });
      const list: unknown = profile?.["watchlist"];
      return Array.isArray(list) ? list.map(String) : [];
    });
  });

export const toggleWatchlist = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ stockId: z.string().min(1).max(100), watch: z.boolean() }))
  .handler(async ({ data, context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const profiles = db.collection<{ id: string; watchlist?: string[] }>("profiles");
      if (data.watch)
        await profiles.updateOne(
          { id: context.mongoUser.id },
          { $addToSet: { watchlist: data.stockId } },
        );
      else
        await profiles.updateOne(
          { id: context.mongoUser.id },
          { $pull: { watchlist: data.stockId } },
        );
      return { ok: true };
    });
  });

export const savePayoutSetup = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      method: z.enum(["bKash", "Nagad", "Rocket", "Bank Transfer"]),
      accountNumber: z.string().trim().min(3).max(60),
      accountName: z.string().trim().max(120),
      bankName: z.string().trim().max(120),
      branch: z.string().trim().max(120),
      routing: z.string().trim().max(40),
    }),
  )
  .handler(async ({ data, context }) => {
    if (data.method === "Bank Transfer" && !data.bankName)
      throw new Error("Enter the bank name for a bank transfer");
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db.collection("profiles").updateOne(
        { id: context.mongoUser.id },
        {
          $set: {
            payout: {
              method: data.method,
              account_number: data.accountNumber,
              account_name: data.accountName,
              bank_name: data.bankName,
              branch: data.branch,
              routing: data.routing,
            },
          },
        },
      );
      return { ok: true };
    });
  });

export const saveAvatar = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ avatar: z.string().regex(/^avatar-[1-8]$/) }))
  .handler(async ({ data, context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db
        .collection("profiles")
        .updateOne({ id: context.mongoUser.id }, { $set: { avatar_url: data.avatar } });
      return { ok: true };
    });
  });

/** Rows for the investor's downloadable statements, limited to a date range. */
export const getStatementData = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
  )
  .handler(async ({ data, context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const userId = context.mongoUser.id;
      // Dates are Bangladesh days (UTC+6).
      const range = {
        $gte: new Date(`${data.from}T00:00:00+06:00`),
        $lte: new Date(`${data.to}T23:59:59.999+06:00`),
      };
      const [profileDoc, walletDoc, holdingDocs, stockDocs, orderDocs, transactionDocs] =
        await Promise.all([
          db.collection("profiles").findOne({ id: userId }),
          db.collection("wallets").findOne({ user_id: userId }),
          db
            .collection("holdings")
            .find({ user_id: userId, quantity: { $gt: 0 } })
            .toArray(),
          db.collection("stocks").find({}).toArray(),
          db
            .collection("orders")
            .find({ user_id: userId, created_at: range })
            .sort({ created_at: -1 })
            .limit(2000)
            .toArray(),
          db
            .collection("transactions")
            .find({ user_id: userId, created_at: range })
            .sort({ created_at: -1 })
            .limit(2000)
            .toArray(),
        ]);
      const stocks = new Map(stockDocs.map((doc) => [String(doc["id"]), toStock(doc)]));
      return {
        profile: profileDoc ? toProfile(profileDoc) : null,
        wallet: toWallet(walletDoc, userId),
        holdings: holdingDocs.map((doc) => {
          const holding = toHolding(doc);
          const stock = stocks.get(holding.stock_id);
          return {
            ...holding,
            symbol: stock?.symbol ?? "—",
            name: stock?.name ?? "",
            price: stock?.price ?? 0,
          };
        }),
        orders: orderDocs.map((doc) => {
          const order = toOrder(doc);
          return { ...order, symbol: stocks.get(order.stock_id)?.symbol ?? "—" };
        }),
        transactions: transactionDocs.map(toTransaction),
      };
    });
  });
