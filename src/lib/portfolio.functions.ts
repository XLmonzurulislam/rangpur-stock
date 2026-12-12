import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";
import {
  toFundRequest,
  toHolding,
  toOrder,
  toProfile,
  toSettings,
  toStock,
  toTransaction,
  toWallet,
} from "@/lib/mongo-dto.server";
import { validateFundControl } from "@/lib/platform-settings";
import { setMongoPassword } from "@/lib/mongo-auth.server";

export const getMongoPortfolioData = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const userId = context.mongoUser.id;
      const [
        profileDoc,
        walletDoc,
        settingsDoc,
        holdingDocs,
        transactionDocs,
        fundDocs,
        stockDocs,
        orderDocs,
      ] = await Promise.all([
        db.collection("profiles").findOne({ id: userId }),
        db.collection("wallets").findOne({ user_id: userId }),
        db.collection("settings").findOne({ id: 1 }),
        db
          .collection("holdings")
          .find({ user_id: userId, quantity: { $gt: 0 } })
          .sort({ updated_at: -1 })
          .toArray(),
        db
          .collection("transactions")
          .find({ user_id: userId })
          .sort({ created_at: -1 })
          .limit(50)
          .toArray(),
        db
          .collection("fund_requests")
          .find({ user_id: userId })
          .sort({ created_at: -1 })
          .limit(30)
          .toArray(),
        db.collection("stocks").find({}).toArray(),
        db
          .collection("orders")
          .find({ user_id: userId })
          .sort({ created_at: -1 })
          .limit(100)
          .toArray(),
      ]);
      const stockMap = new Map(
        stockDocs.map((doc) => {
          const stock = toStock(doc);
          return [stock.id, stock] as const;
        }),
      );
      return {
        profile: profileDoc ? toProfile(profileDoc) : null,
        wallet: toWallet(walletDoc, userId),
        settings: toSettings(settingsDoc),
        holdings: holdingDocs.map((doc) => {
          const holding = toHolding(doc);
          const stock = stockMap.get(holding.stock_id);
          return {
            ...holding,
            stocks: stock
              ? {
                  symbol: stock.symbol,
                  name: stock.name,
                  price: stock.price,
                  category: stock.category,
                  is_active: stock.is_active,
                }
              : null,
          };
        }),
        transactions: transactionDocs.map(toTransaction),
        fundRequests: fundDocs.map(toFundRequest),
        orders: orderDocs.map((doc) => {
          const order = toOrder(doc);
          const stock = stockMap.get(order.stock_id);
          return { ...order, stocks: stock ? { symbol: stock.symbol } : null };
        }),
      };
    });
  });

export const requestMongoFund = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      type: z.enum(["deposit", "withdraw"]),
      amount: z.number().positive().max(100_000_000),
      method: z.string().trim().min(1).max(80),
      reference: z.string().trim().min(1).max(160),
    }),
  )
  .handler(async ({ data, context }) => {
    const userId = context.mongoUser.id;
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const profile = await db.collection("profiles").findOne({ id: userId }, { session });
        if (profile?.["status"] !== "active") throw new Error("Account suspended");
        const now = new Date();
        const settingsDoc = await db.collection("settings").findOne({ id: 1 }, { session });
        validateFundControl(toSettings(settingsDoc), data.type, data.amount);

        if (data.type === "withdraw") {
          const wallet = await db.collection("wallets").findOne({ user_id: userId }, { session });
          const oldBalance = Number(wallet?.["balance"] ?? 0);
          if (!wallet || oldBalance < data.amount) throw new Error("Insufficient balance");
          const balance = Number((oldBalance - data.amount).toFixed(2));
          await db
            .collection("wallets")
            .updateOne({ user_id: userId }, { $set: { balance, updated_at: now } }, { session });
          await db.collection("transactions").insertOne(
            {
              id: crypto.randomUUID(),
              user_id: userId,
              type: "withdraw",
              amount: -data.amount,
              balance_after: balance,
              note: "Withdrawal requested (on hold)",
              created_at: now,
            },
            { session },
          );
        }

        const requestId = crypto.randomUUID();
        await db.collection("fund_requests").insertOne(
          {
            id: requestId,
            user_id: userId,
            type: data.type,
            amount: data.amount,
            method: data.method,
            reference: data.reference,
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

export const updateMongoProfile = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      fullName: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(40),
      boAccount: z.string().trim().max(40),
      nid: z.string().trim().max(60),
      address: z.string().trim().max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const profile = await db.collection("profiles").findOne({ id: context.mongoUser.id });
      await db.collection("profiles").updateOne(
        { id: context.mongoUser.id },
        {
          $set: {
            full_name: data.fullName,
            phone: data.phone,
            bo_account: data.boAccount,
            nid: data.nid,
            ...(profile?.["nid"] !== data.nid ? { nid_verified: false } : {}),
            address: data.address,
          },
        },
      );
      return { ok: true };
    });
  });

export const changeMongoPassword = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: z.string().min(6).max(200),
    }),
  )
  .handler(async ({ data, context }) => {
    await setMongoPassword(
      context.mongoUri,
      context.mongoDatabaseName,
      context.mongoUser.id,
      data.newPassword,
      data.currentPassword,
    );
    return { ok: true };
  });
