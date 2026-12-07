import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";
import {
  toFundRequest,
  toOwnerTransaction,
  toProfile,
  toSettings,
  toStock,
  toStockRequest,
  toWallet,
} from "@/lib/mongo-dto.server";
import { isPayoutSetupComplete, payoutReference } from "@/lib/owner-rules";
import { validateFundControl } from "@/lib/platform-settings";

/** Everything the owner's "My Company" page shows. */
export const getCompanyData = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const userId = context.mongoUser.id;
      const [profileDoc, walletDoc, settingsDoc, stockDocs, requestDocs, payoutDocs, ledgerDocs] =
        await Promise.all([
          db.collection("profiles").findOne({ id: userId }),
          db.collection("wallets").findOne({ user_id: userId }),
          db.collection("settings").findOne({ id: 1 }),
          db.collection("stocks").find({ owner_id: userId }).sort({ created_at: -1 }).toArray(),
          db
            .collection("stock_requests")
            .find({ user_id: userId })
            .sort({ created_at: -1 })
            .limit(50)
            .toArray(),
          db
            .collection("fund_requests")
            .find({ user_id: userId, type: "payout" })
            .sort({ created_at: -1 })
            .limit(30)
            .toArray(),
          db
            .collection("owner_transactions")
            .find({ user_id: userId })
            .sort({ created_at: -1 })
            .limit(100)
            .toArray(),
        ]);
      const stockIds = stockDocs.map((doc) => String(doc["id"]));
      const [heldRows, earnedRows] = stockIds.length
        ? await Promise.all([
            db
              .collection("holdings")
              .aggregate([
                { $match: { stock_id: { $in: stockIds }, quantity: { $gt: 0 } } },
                {
                  $group: {
                    _id: "$stock_id",
                    quantity: { $sum: "$quantity" },
                    investors: { $addToSet: "$user_id" },
                  },
                },
              ])
              .toArray(),
            db
              .collection("owner_transactions")
              .aggregate([
                { $match: { user_id: userId, type: "sale", stock_id: { $in: stockIds } } },
                {
                  $group: { _id: "$stock_id", earned: { $sum: "$amount" }, sold: { $sum: "$quantity" } },
                },
              ])
              .toArray(),
          ])
        : [[], []];
      const held = new Map(heldRows.map((row) => [String(row["_id"]), row]));
      const earned = new Map(earnedRows.map((row) => [String(row["_id"]), row]));
      const settings = toSettings(settingsDoc);
      return {
        profile: profileDoc ? toProfile(profileDoc) : null,
        wallet: toWallet(walletDoc, userId),
        settings: {
          market_open: settings.market_open,
          min_withdrawal: settings.min_withdrawal ?? 0,
          withdrawals_enabled: settings.withdrawals_enabled !== false,
        },
        stocks: stockDocs.map((doc) => {
          const stock = toStock(doc);
          const heldRow = held.get(stock.id);
          const earnedRow = earned.get(stock.id);
          return {
            ...stock,
            held: Number(heldRow?.["quantity"] ?? 0),
            investors: Array.isArray(heldRow?.["investors"]) ? heldRow["investors"].length : 0,
            earned: Number(earnedRow?.["earned"] ?? 0),
            sold: Number(earnedRow?.["sold"] ?? 0),
          };
        }),
        requests: requestDocs.map(toStockRequest),
        payouts: payoutDocs.map(toFundRequest),
        ledger: ledgerDocs.map(toOwnerTransaction),
      };
    });
  });

const stockFields = {
  name: z.string().trim().min(2).max(200),
  sector: z.string().trim().min(1).max(100),
  price: z.number().positive().max(10_000_000),
  totalShares: z.number().int().min(1).max(1_000_000_000),
  faceValue: z.number().min(0).max(10_000_000),
  description: z.string().trim().max(2000),
};

/**
 * Files a request to list a new share or change an owned one. Each needs a one-time
 * permission from the admin, which is spent here; nothing changes until the admin approves.
 */
export const submitStockRequest = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.discriminatedUnion("type", [
      z.object({
        type: z.literal("create"),
        symbol: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{2,12}$/, "Symbol must be 2-12 letters or numbers"),
        ...stockFields,
      }),
      z.object({ type: z.literal("edit"), stockId: z.string().min(1), ...stockFields }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const userId = context.mongoUser.id;
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const profile = await db.collection("profiles").findOne({ id: userId }, { session });
        if (profile?.["status"] !== "active") throw new Error("Account suspended");

        let symbol: string;
        let stockId: string | null = null;
        if (data.type === "create") {
          symbol = data.symbol;
          const [stock, pending] = await Promise.all([
            db.collection("stocks").findOne({ symbol }, { session }),
            db
              .collection("stock_requests")
              .findOne({ type: "create", symbol, status: "pending" }, { session }),
          ]);
          if (stock || pending) throw new Error("This symbol is already taken");
        } else {
          const stock = await db.collection("stocks").findOne({ id: data.stockId }, { session });
          if (!stock || stock["owner_id"] !== userId) throw new Error("This is not your share");
          if (stock["closed_at"]) throw new Error("This share is closed and cannot be edited");
          const pending = await db
            .collection("stock_requests")
            .findOne({ type: "edit", stock_id: data.stockId, status: "pending" }, { session });
          if (pending) throw new Error("An edit for this share is already waiting for admin");
          symbol = String(stock["symbol"]);
          stockId = data.stockId;
        }

        const creditField = data.type === "create" ? "stock_create_credits" : "stock_edit_credits";
        const spent = await db
          .collection("profiles")
          .updateOne(
            { id: userId, [creditField]: { $gte: 1 } },
            { $set: { [creditField]: 0 } },
            { session },
          );
        if (spent.modifiedCount !== 1)
          throw new Error(
            data.type === "create"
              ? "You need admin permission to create a share"
              : "You need admin permission to edit your share",
          );

        const id = crypto.randomUUID();
        await db.collection("stock_requests").insertOne(
          {
            id,
            user_id: userId,
            type: data.type,
            stock_id: stockId,
            symbol,
            name: data.name,
            sector: data.sector,
            price: data.price,
            total_shares: data.totalShares,
            face_value: data.faceValue,
            description: data.description,
            status: "pending",
            admin_note: "",
            reviewed_at: null,
            created_at: new Date(),
          },
          { session },
        );
        return { id };
      },
    );
  });

/** Holds the amount from the owner's Sell Balance until the admin pays or rejects it. */
export const requestOwnerPayout = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ amount: z.number().positive().max(100_000_000) }))
  .handler(async ({ data, context }) => {
    const userId = context.mongoUser.id;
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const [profileDoc, settingsDoc, wallet] = await Promise.all([
          db.collection("profiles").findOne({ id: userId }, { session }),
          db.collection("settings").findOne({ id: 1 }, { session }),
          db.collection("wallets").findOne({ user_id: userId }, { session }),
        ]);
        if (profileDoc?.["status"] !== "active") throw new Error("Account suspended");
        const setup = toProfile(profileDoc).payout;
        if (!isPayoutSetupComplete(setup))
          throw new Error("Set up your payment details in your profile first");
        validateFundControl(toSettings(settingsDoc), "withdraw", data.amount);
        const oldBalance = Number(wallet?.["sell_balance"] ?? 0);
        if (!wallet || oldBalance < data.amount) throw new Error("Not enough Sell Balance");
        const balance = Number((oldBalance - data.amount).toFixed(2));
        const now = new Date();
        await db
          .collection("wallets")
          .updateOne(
            { user_id: userId },
            { $set: { sell_balance: balance, updated_at: now } },
            { session },
          );
        const requestId = crypto.randomUUID();
        await db.collection("owner_transactions").insertOne(
          {
            id: crypto.randomUUID(),
            user_id: userId,
            stock_id: null,
            type: "payout",
            amount: -data.amount,
            balance_after: balance,
            note: `Payout requested to ${setup.method} (on hold)`,
            created_at: now,
          },
          { session },
        );
        await db.collection("fund_requests").insertOne(
          {
            id: requestId,
            user_id: userId,
            type: "payout",
            amount: data.amount,
            method: setup.method,
            reference: payoutReference(setup),
            status: "pending",
            admin_note: "",
            reviewed_at: null,
            created_at: now,
          },
          { session },
        );
        return { id: requestId };
      },
    );
  });
