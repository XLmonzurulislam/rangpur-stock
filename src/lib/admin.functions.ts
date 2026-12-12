import { addNotification } from "@/lib/notifications.server";
import { payoutRefund } from "@/lib/admin-owner-rules";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";
import type { InvestmentRow } from "@/lib/admin-report";
import { groupInvestmentBySector } from "@/lib/admin-report";
import { calcCloseSettlement } from "@/lib/share-close";
import { assertStockDeletable, validateStockSupply } from "@/lib/stock-admin-rules";
import { setMongoPassword } from "@/lib/mongo-auth.server";
import { encryptGmailAppPassword, sendMongoGmailTest, toEmailSettings } from "@/lib/gmail.server";
import {
  toAnnouncement,
  toFundRequest,
  toHolding,
  toProfile,
  toSettings,
  toStock,
  toTransaction,
  toUserRole,
  toWallet,
} from "@/lib/mongo-dto.server";

function assertAdmin(isAdmin: boolean) {
  if (!isAdmin) throw new Error("Admin access required");
}

export const getMongoAdminData = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const [
        profiles,
        walletDocs,
        roles,
        stocks,
        holdings,
        fundRequests,
        transactions,
        settings,
        announcements,
      ] = await Promise.all([
        db.collection("profiles").find({}).sort({ created_at: -1 }).toArray(),
        db.collection("wallets").find({}).toArray(),
        db.collection("user_roles").find({}).toArray(),
        db.collection("stocks").find({}).sort({ symbol: 1 }).toArray(),
        db
          .collection("holdings")
          .find({ quantity: { $gt: 0 } })
          .toArray(),
        db.collection("fund_requests").find({}).sort({ created_at: -1 }).toArray(),
        db.collection("transactions").find({}).sort({ created_at: -1 }).limit(50).toArray(),
        db.collection("settings").findOne({ id: 1 }),
        db.collection("announcements").find({}).sort({ created_at: -1 }).limit(20).toArray(),
      ]);
      return {
        profiles: profiles.map(toProfile),
        wallets: walletDocs.map((doc) => toWallet(doc, String(doc["user_id"]))),
        roles: roles.map(toUserRole),
        stocks: stocks.map(toStock),
        holdings: holdings.map(toHolding),
        fundRequests: fundRequests.map(toFundRequest),
        transactions: transactions.map(toTransaction),
        settings: toSettings(settings),
        emailSettings: toEmailSettings(settings),
        announcements: announcements.map(toAnnouncement),
      };
    });
  });

export const adminAdjustMongoBalance = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      userId: z.string().min(1),
      amount: z.number().positive().max(100_000_000),
      type: z.enum(["admin_credit", "admin_debit", "profit", "loss", "dividend"]),
      note: z.string().max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const wallet = await db
          .collection("wallets")
          .findOne({ user_id: data.userId }, { session });
        if (!wallet) throw new Error("Wallet not found");
        const delta =
          data.type === "admin_debit" || data.type === "loss" ? -data.amount : data.amount;
        const balance = Number((Number(wallet["balance"]) + delta).toFixed(2));
        if (balance < 0) throw new Error("Balance would go negative");
        const now = new Date();
        await db
          .collection("wallets")
          .updateOne({ user_id: data.userId }, { $set: { balance, updated_at: now } }, { session });
        await db.collection("transactions").insertOne(
          {
            id: crypto.randomUUID(),
            user_id: data.userId,
            type: data.type,
            amount: delta,
            balance_after: balance,
            note: data.note,
            created_at: now,
          },
          { session },
        );
        return { ok: true };
      },
    );
  });

export const adminAdjustMongoHolding = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      userId: z.string().min(1),
      stockId: z.string().min(1),
      delta: z.number().int().min(-1_000_000).max(1_000_000),
      averagePrice: z.number().positive().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    if (data.delta === 0) throw new Error("Quantity change required");
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const [stock, holding] = await Promise.all([
          db.collection("stocks").findOne({ id: data.stockId }, { session }),
          db
            .collection("holdings")
            .findOne({ user_id: data.userId, stock_id: data.stockId }, { session }),
        ]);
        if (!stock) throw new Error("Stock not found");
        if (stock["closed_at"] && data.delta > 0)
          throw new Error("This share is closed; shares cannot be added");
        if (!holding && data.delta < 0) throw new Error("No shares to remove");
        const oldQuantity = Number(holding?.["quantity"] ?? 0);
        const newQuantity = oldQuantity + data.delta;
        if (newQuantity < 0) throw new Error("Not enough shares");
        const oldAverage = Number(holding?.["avg_price"] ?? stock["price"]);
        const averagePrice =
          data.delta > 0 && data.averagePrice !== undefined
            ? (oldAverage * oldQuantity + data.averagePrice * data.delta) / newQuantity
            : oldAverage;
        await db.collection("holdings").updateOne(
          { user_id: data.userId, stock_id: data.stockId },
          {
            $set: { quantity: newQuantity, avg_price: averagePrice, updated_at: new Date() },
            $setOnInsert: { id: crypto.randomUUID(), user_id: data.userId, stock_id: data.stockId },
          },
          { upsert: true, session },
        );
        return { ok: true };
      },
    );
  });

export const adminSetMongoUserStatus = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ userId: z.string().min(1), status: z.enum(["active", "suspended"]) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db
        .collection("profiles")
        .updateOne({ id: data.userId }, { $set: { status: data.status } });
      if (data.status === "suspended")
        await db.collection("sessions").deleteMany({ user_id: data.userId });
      return { ok: true };
    });
  });

/** Email recovery is not available, so an admin sets a new password for an investor who forgot theirs. */
export const adminResetMongoPassword = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ userId: z.string().min(1), newPassword: z.string().min(6).max(200) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    await setMongoPassword(
      context.mongoUri,
      context.mongoDatabaseName,
      data.userId,
      data.newPassword,
    );
    return { ok: true };
  });

export const adminSetMongoRole = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ userId: z.string().min(1), makeAdmin: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    if (!data.makeAdmin && data.userId === context.mongoUser.id)
      throw new Error("Cannot remove your own admin role");
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      if (data.makeAdmin) {
        await db
          .collection("user_roles")
          .updateOne(
            { user_id: data.userId, role: "admin" },
            { $setOnInsert: { id: crypto.randomUUID(), user_id: data.userId, role: "admin" } },
            { upsert: true },
          );
      } else {
        await db.collection("user_roles").deleteOne({ user_id: data.userId, role: "admin" });
      }
      return { ok: true };
    });
  });

export const adminSaveMongoSettings = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      commissionRate: z.number().min(0).max(0.2),
      minDeposit: z.number().min(0).max(100_000_000),
      depositInstructions: z.string().max(2000),
      marketOpen: z.boolean().optional(),
      buyEnabled: z.boolean().optional(),
      sellEnabled: z.boolean().optional(),
      withdrawalsEnabled: z.boolean().optional(),
      minWithdrawal: z.number().min(0).max(100_000_000).optional(),
      maxOrderQuantity: z.number().int().min(1).max(1_000_000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db.collection("settings").updateOne(
        { id: 1 },
        {
          $set: {
            commission_rate: data.commissionRate,
            min_deposit: data.minDeposit,
            deposit_instructions: data.depositInstructions,
            ...(data.marketOpen === undefined ? {} : { market_open: data.marketOpen }),
            updated_at: new Date(),
            ...(data.buyEnabled === undefined ? {} : { buy_enabled: data.buyEnabled }),
            ...(data.sellEnabled === undefined ? {} : { sell_enabled: data.sellEnabled }),
            ...(data.withdrawalsEnabled === undefined
              ? {}
              : { withdrawals_enabled: data.withdrawalsEnabled }),
            ...(data.minWithdrawal === undefined ? {} : { min_withdrawal: data.minWithdrawal }),
            ...(data.maxOrderQuantity === undefined
              ? {}
              : { max_order_quantity: data.maxOrderQuantity }),
          },
          $setOnInsert: { id: 1 },
        },
        { upsert: true },
      );
      return { ok: true };
    });
  });

export const adminSaveMongoEmailSettings = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      gmailAddress: z.string().trim().toLowerCase().email().max(200),
      senderName: z.string().trim().min(1).max(100),
      appPassword: z.string().max(200),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    const appPassword = data.appPassword.replace(/\s/g, "");
    // The key stays on the server; only the encrypted password is stored.
    const encrypted = appPassword
      ? await encryptGmailAppPassword(
          appPassword,
          process.env["EMAIL_SETTINGS_ENCRYPTION_KEY"] ?? "",
        )
      : "";
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      if (!encrypted) {
        const current = await db.collection("settings").findOne({ id: 1 });
        if (!toEmailSettings(current).has_app_password)
          throw new Error("Enter the Gmail app password");
      }
      await db.collection("settings").updateOne(
        { id: 1 },
        {
          $set: {
            gmail_address: data.gmailAddress,
            email_sender_name: data.senderName,
            email_updated_at: new Date(),
            ...(encrypted ? { gmail_app_password_encrypted: encrypted } : {}),
          },
          $setOnInsert: { id: 1 },
        },
        { upsert: true },
      );
      return { ok: true };
    });
  });

export const adminTestMongoEmailSettings = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    await sendMongoGmailTest(context.mongoUri, context.mongoDatabaseName);
    return { ok: true };
  });

export const getMongoAdminReport = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const [
        stocks,
        holdings,
        orders,
        walletTotals,
        investors,
        activeInvestors,
        funds,
        recentOrders,
      ] = await Promise.all([
        db.collection("stocks").find({}).toArray(),
        db
          .collection("holdings")
          .aggregate([
            { $match: { quantity: { $gt: 0 } } },
            {
              $group: {
                _id: "$stock_id",
                quantity: { $sum: "$quantity" },
                invested: { $sum: { $multiply: ["$quantity", "$avg_price"] } },
                users: { $addToSet: "$user_id" },
              },
            },
          ])
          .toArray(),
        db
          .collection("orders")
          .aggregate([
            { $match: { status: "executed" } },
            {
              $group: {
                _id: "$stock_id",
                purchases: { $sum: { $cond: [{ $eq: ["$side", "buy"] }, "$total", 0] } },
                sales: { $sum: { $cond: [{ $eq: ["$side", "sell"] }, "$total", 0] } },
                fees: { $sum: "$commission" },
                count: { $sum: 1 },
                realized: { $sum: "$realized_pl" },
              },
            },
          ])
          .toArray(),
        db
          .collection("wallets")
          .aggregate([{ $group: { _id: null, total: { $sum: "$balance" } } }])
          .toArray(),
        db.collection("profiles").countDocuments({}),
        db.collection("profiles").countDocuments({ status: "active" }),
        db
          .collection("fund_requests")
          .aggregate([
            {
              $group: {
                _id: { type: "$type", status: "$status" },
                amount: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
          ])
          .toArray(),
        db
          .collection("orders")
          .find({ status: "executed" })
          .sort({ created_at: -1 })
          .limit(100)
          .toArray(),
      ]);
      const holdingMap = new Map(holdings.map((row) => [String(row["_id"]), row]));
      const orderMap = new Map(orders.map((row) => [String(row["_id"]), row]));
      const stockMap = new Map(stocks.map((row) => [String(row["id"]), row]));
      const ids = new Set([...stockMap.keys(), ...holdingMap.keys(), ...orderMap.keys()]);
      const investments: InvestmentRow[] = [...ids]
        .map((stockId) => {
          const stock = stockMap.get(stockId);
          const holding = holdingMap.get(stockId);
          const order = orderMap.get(stockId);
          const quantity = Number(holding?.["quantity"] ?? 0);
          return {
            stockId,
            symbol: String(stock?.["symbol"] ?? "Unlisted"),
            sector: String(stock?.["sector"] ?? "Unclassified"),
            quantity,
            invested: Number(holding?.["invested"] ?? 0),
            marketValue: quantity * Number(stock?.["price"] ?? 0),
            purchases: Number(order?.["purchases"] ?? 0),
            sales: Number(order?.["sales"] ?? 0),
            fees: Number(order?.["fees"] ?? 0),
            investors: Array.isArray(holding?.["users"]) ? holding["users"].length : 0,
          };
        })
        .sort((a, b) => b.invested - a.invested);
      const fundTotals = funds.map((row) => ({
        type: String(row["_id"]["type"]),
        status: String(row["_id"]["status"]),
        amount: Number(row["amount"]),
        count: Number(row["count"]),
      }));
      return {
        investments,
        sectors: groupInvestmentBySector(investments),
        fundTotals,
        totals: {
          investors,
          activeInvestors,
          stocks: stocks.length,
          cash: Number(walletTotals[0]?.["total"] ?? 0),
          invested: investments.reduce((sum, r) => sum + r.invested, 0),
          marketValue: investments.reduce((sum, r) => sum + r.marketValue, 0),
          purchases: investments.reduce((sum, r) => sum + r.purchases, 0),
          sales: investments.reduce((sum, r) => sum + r.sales, 0),
          fees: investments.reduce((sum, r) => sum + r.fees, 0),
          executedOrders: orders.reduce((sum, r) => sum + Number(r["count"]), 0),
          realizedPl: orders.reduce((sum, r) => sum + Number(r["realized"] ?? 0), 0),
        },
        recentOrders: recentOrders.map((row) => ({
          id: String(row["id"]),
          userId: String(row["user_id"]),
          symbol: String(stockMap.get(String(row["stock_id"]))?.["symbol"] ?? "Unlisted"),
          side: String(row["side"]),
          quantity: Number(row["quantity"]),
          total: Number(row["total"]),
          fee: Number(row["commission"] ?? 0),
          createdAt:
            row["created_at"] instanceof Date
              ? row["created_at"].toISOString()
              : String(row["created_at"]),
        })),
      };
    });
  });

export const adminNewMongoTradingDay = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db.collection("stocks").updateMany({}, [
        {
          $set: {
            prev_close: "$price",
            open_price: "$price",
            high: "$price",
            low: "$price",
            volume: 0,
            updated_at: new Date(),
          },
        },
      ]);
      return { ok: true };
    });
  });

export const adminAddMongoStock = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      symbol: z.string().trim().min(1).max(20),
      name: z.string().trim().min(1).max(200),
      sector: z.string().trim().min(1).max(100),
      category: z.enum(["A", "B", "N", "Z"]),
      price: z.number().positive().max(10_000_000),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const symbol = data.symbol.toUpperCase();
      if (await db.collection("stocks").findOne({ symbol }))
        throw new Error("Stock symbol already exists");
      const now = new Date();
      const id = crypto.randomUUID();
      await db.collection("stocks").insertOne({
        id,
        symbol,
        name: data.name,
        sector: data.sector,
        category: data.category,
        price: data.price,
        prev_close: data.price,
        open_price: data.price,
        high: data.price,
        low: data.price,
        volume: 0,
        is_active: true,
        created_at: now,
        updated_at: now,
      });
      await db
        .collection("price_history")
        .insertOne({ stock_id: id, price: data.price, created_at: now });
      return { id };
    });
  });

export const adminEditMongoStock = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      stockId: z.string().min(1),
      symbol: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9.-]{1,20}$/),
      name: z.string().trim().min(1).max(200),
      sector: z.string().trim().min(1).max(100),
      category: z.enum(["A", "B", "N", "Z"]),
      description: z.string().trim().max(5000),
      totalShares: z.number().int().nonnegative().max(1_000_000_000),
      faceValue: z.number().nonnegative().max(10_000_000),
    }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const stock = await db.collection("stocks").findOne({ id: data.stockId }, { session });
        if (!stock) throw new Error("Stock not found");
        if (stock["closed_at"]) throw new Error("Closed markets cannot be edited");
        const duplicate = await db
          .collection("stocks")
          .findOne({ symbol: data.symbol, id: { $ne: data.stockId } }, { session });
        if (duplicate) throw new Error("Stock symbol already exists");
        const [held] = await db
          .collection("holdings")
          .aggregate(
            [
              { $match: { stock_id: data.stockId, quantity: { $gt: 0 } } },
              { $group: { _id: null, quantity: { $sum: "$quantity" } } },
            ],
            { session },
          )
          .toArray();
        validateStockSupply(data.totalShares, Number(held?.["quantity"] ?? 0));
        const now = new Date();
        const changes = {
          symbol: data.symbol,
          name: data.name,
          sector: data.sector,
          category: data.category,
          description: data.description,
          total_shares: data.totalShares,
          face_value: data.faceValue,
        };
        await db
          .collection("stocks")
          .updateOne({ id: data.stockId }, { $set: { ...changes, updated_at: now } }, { session });
        await db.collection("stock_admin_history").insertOne(
          {
            id: crypto.randomUUID(),
            stock_id: data.stockId,
            admin_id: context.mongoUser.id,
            action: "edit",
            before: stock,
            after: changes,
            created_at: now,
          },
          { session },
        );
        return { ok: true };
      },
    );
  });

export const adminDeleteMongoStock = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ stockId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const stock = await db.collection("stocks").findOne({ id: data.stockId }, { session });
        if (!stock) throw new Error("Stock not found");
        // Keep all investor and owner history, including positions already sold.
        for (const collection of ["holdings", "orders", "owner_transactions", "stock_requests"]) {
          const record = await db
            .collection(collection)
            .findOne({ stock_id: data.stockId }, { session });
          assertStockDeletable(Boolean(record));
        }
        await db.collection("stock_admin_history").insertOne(
          {
            id: crypto.randomUUID(),
            stock_id: data.stockId,
            admin_id: context.mongoUser.id,
            action: "delete",
            before: stock,
            created_at: new Date(),
          },
          { session },
        );
        await db.collection("stocks").deleteOne({ id: data.stockId }, { session });
        await db.collection("price_history").deleteMany({ stock_id: data.stockId }, { session });
        return { ok: true };
      },
    );
  });

export const adminUpdateMongoPrice = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({ stockId: z.string().min(1), price: z.number().positive().max(10_000_000) }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const stock = await db.collection("stocks").findOne({ id: data.stockId }, { session });
        if (!stock) throw new Error("Stock not found");
        if (stock["closed_at"]) throw new Error("This share is closed; its price cannot change");
        const now = new Date();
        await db.collection("stocks").updateOne(
          { id: data.stockId },
          {
            $set: {
              price: data.price,
              high: Math.max(Number(stock["high"]), data.price),
              low: Math.min(Number(stock["low"]), data.price),
              updated_at: now,
            },
          },
          { session },
        );
        await db
          .collection("price_history")
          .insertOne({ stock_id: data.stockId, price: data.price, created_at: now }, { session });
        return { ok: true };
      },
    );
  });

export const adminToggleMongoStock = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ stockId: z.string().min(1), isActive: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const stock = await db.collection("stocks").findOne({ id: data.stockId });
      if (!stock) throw new Error("Stock not found");
      if (stock["closed_at"]) throw new Error("This share is closed and cannot be reopened");
      await db
        .collection("stocks")
        .updateOne(
          { id: data.stockId },
          { $set: { is_active: data.isActive, updated_at: new Date() } },
        );
      return { ok: true };
    });
  });

/** Closes a share for good: every owner's holding is sold at the current price. */
export const adminCloseMongoStock = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ stockId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const [stock, settingsDoc, holdings] = await Promise.all([
          db.collection("stocks").findOne({ id: data.stockId }, { session }),
          db.collection("settings").findOne({ id: 1 }, { session }),
          db
            .collection("holdings")
            .find({ stock_id: data.stockId, quantity: { $gt: 0 } }, { session })
            .toArray(),
        ]);
        if (!stock) throw new Error("Stock not found");
        if (stock["closed_at"]) throw new Error("This share is already closed");
        const price = Number(stock["price"]);
        const symbol = String(stock["symbol"]);
        const rate = toSettings(settingsDoc).commission_rate;
        const now = new Date();

        // One owner can hold several rows for the same share; pay each wallet once.
        const owners = new Map<string, { quantity: number; cost: number }>();
        for (const holding of holdings) {
          const userId = String(holding["user_id"]);
          const quantity = Number(holding["quantity"]);
          const current = owners.get(userId) ?? { quantity: 0, cost: 0 };
          current.quantity += quantity;
          current.cost += quantity * Number(holding["avg_price"] ?? 0);
          owners.set(userId, current);
        }
        const wallets = await db
          .collection("wallets")
          .find({ user_id: { $in: [...owners.keys()] } }, { session })
          .toArray();
        const balances = new Map(wallets.map((w) => [String(w["user_id"]), Number(w["balance"])]));

        let paid = 0;
        let sharesSold = 0;
        for (const [userId, owner] of owners) {
          const settlement = calcCloseSettlement(
            price,
            owner.quantity,
            owner.cost / owner.quantity,
            rate,
          );
          const balance = Number(((balances.get(userId) ?? 0) + settlement.net).toFixed(2));
          paid += settlement.net;
          sharesSold += owner.quantity;
          await db
            .collection("wallets")
            .updateOne(
              { user_id: userId },
              { $set: { balance, updated_at: now } },
              { upsert: true, session },
            );
          await db.collection("orders").insertOne(
            {
              id: crypto.randomUUID(),
              user_id: userId,
              stock_id: data.stockId,
              side: "sell",
              quantity: owner.quantity,
              price,
              total: settlement.gross,
              commission: settlement.commission,
              realized_pl: settlement.realizedPl,
              status: "executed",
              created_at: now,
            },
            { session },
          );
          await db.collection("transactions").insertOne(
            {
              id: crypto.randomUUID(),
              user_id: userId,
              type: "sell",
              amount: settlement.net,
              balance_after: balance,
              note: `${symbol} closed · Auto-sold ${owner.quantity} @ ${price} · Platform fee ${settlement.commission.toFixed(2)} BDT`,
              created_at: now,
            },
            { session },
          );
        }
        await db
          .collection("holdings")
          .updateMany(
            { stock_id: data.stockId },
            { $set: { quantity: 0, avg_price: 0, updated_at: now } },
            { session },
          );
        await db
          .collection("stocks")
          .updateOne(
            { id: data.stockId },
            { $set: { is_active: false, closed_at: now, updated_at: now } },
            { session },
          );
        return { owners: owners.size, sharesSold, paid: Number(paid.toFixed(2)) };
      },
    );
  });

export const adminAddMongoAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({ title: z.string().trim().min(1).max(200), body: z.string().trim().max(2000) }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const id = crypto.randomUUID();
      await db
        .collection("announcements")
        .insertOne({ id, title: data.title, body: data.body, created_at: new Date() });
      return { id };
    });
  });

export const adminDeleteMongoAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      await db.collection("announcements").deleteOne({ id: data.id });
      return { ok: true };
    });
  });

export const adminReviewMongoFund = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({ id: z.string().min(1), approve: z.boolean(), note: z.string().max(500) }),
  )
  .handler(async ({ data, context }) => {
    assertAdmin(context.mongoUser.isAdmin);
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const request = await db.collection("fund_requests").findOne({ id: data.id }, { session });
        if (!request || request["status"] !== "pending") throw new Error("Request not pending");
        const now = new Date();
        await db.collection("fund_requests").updateOne(
          { id: data.id },
          {
            $set: {
              status: data.approve ? "approved" : "rejected",
              admin_note: data.note,
              reviewed_at: now,
            },
          },
          { session },
        );
        const userId = String(request["user_id"]);
        const amount = Number(request["amount"]);
        const shouldChangeWallet =
          (request["type"] === "deposit" && data.approve) ||
          (request["type"] === "withdraw" && !data.approve);
        if (shouldChangeWallet) {
          const wallet = await db.collection("wallets").findOne({ user_id: userId }, { session });
          if (!wallet) throw new Error("Wallet not found");
          const balance = Number((Number(wallet["balance"]) + amount).toFixed(2));
          await db
            .collection("wallets")
            .updateOne({ user_id: userId }, { $set: { balance, updated_at: now } }, { session });
          await db.collection("transactions").insertOne(
            {
              id: crypto.randomUUID(),
              user_id: userId,
              type: request["type"] === "deposit" ? "deposit" : "refund",
              amount,
              balance_after: balance,
              note:
                request["type"] === "deposit"
                  ? `Deposit approved ${String(request["reference"])}`
                  : "Withdrawal rejected, refunded",
              created_at: now,
            },
            { session },
          );
        }
        const refund = payoutRefund(request["type"], data.approve, amount);
        if (refund) {
          const wallet = await db.collection("wallets").findOne({ user_id: userId }, { session });
          if (!wallet) throw new Error("Wallet not found");
          const balance = Number((Number(wallet["sell_balance"] ?? 0) + refund).toFixed(2));
          await db.collection("wallets").updateOne({ user_id: userId }, { $set: { sell_balance: balance, updated_at: now } }, { session });
          await db.collection("owner_transactions").insertOne({ id: crypto.randomUUID(), user_id: userId, stock_id: null, type: "refund", amount: refund, balance_after: balance, note: "Owner payout rejected, refunded", created_at: now }, { session });
        }
        await addNotification(db, session, { userId, title: `${String(request["type"])} ${data.approve ? "approved" : "rejected"}`, body: `${amount.toFixed(2)} BDT · ${data.note}`, link: request["type"] === "payout" ? "/company" : "/portfolio" });
        return { ok: true };
      },
    );
  });
