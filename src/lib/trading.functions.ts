import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";
import { calcOrderTotals } from "@/lib/format";
import { validateTradingControl } from "@/lib/platform-settings";
import { toHolding, toOrder, toSettings, toStock, toWallet } from "@/lib/mongo-dto.server";
import { addNotification } from "@/lib/notifications.server";
import { assertSharesLeft, calcOwnerBalanceChange } from "@/lib/owner-rules";

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

export const getMongoTradeData = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .handler(async ({ context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const userId = context.mongoUser.id;
      const [stockDocs, settingsDoc, walletDoc, holdingDocs, orderDocs] = await Promise.all([
        db.collection("stocks").find({}).sort({ symbol: 1 }).limit(500).toArray(),
        db.collection("settings").findOne({ id: 1 }),
        db.collection("wallets").findOne({ user_id: userId }),
        db
          .collection("holdings")
          .find({ user_id: userId, quantity: { $gt: 0 } })
          .toArray(),
        db
          .collection("orders")
          .find({ user_id: userId })
          .sort({ created_at: -1 })
          .limit(15)
          .toArray(),
      ]);
      const stocks = stockDocs.map(toStock);
      const stockMap = new Map(stocks.map((stock) => [stock.id, stock]));
      return {
        stocks: stocks.filter((stock) => !stock.is_closed),
        settings: toSettings(settingsDoc),
        wallet: toWallet(walletDoc, userId),
        holdings: holdingDocs.map(toHolding),
        orders: orderDocs.map((doc) => {
          const order = toOrder(doc);
          const stock = stockMap.get(order.stock_id);
          return { ...order, stocks: stock ? { symbol: stock.symbol } : null };
        }),
      };
    });
  });

export const getMongoStockHistory = createServerFn({ method: "GET" })
  .middleware([requireMongoAuth])
  .inputValidator(z.object({ stockId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
      const history = await db
        .collection("price_history")
        .find({ stock_id: data.stockId })
        .sort({ created_at: -1 })
        .limit(40)
        .toArray();
      return history
        .reverse()
        .map((row) => ({ price: Number(row["price"]), created_at: row["created_at"] }));
    });
  });

export const placeMongoOrder = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      stockId: z.string().min(1),
      side: z.enum(["buy", "sell"]),
      quantity: z.number().int().positive().max(1_000_000),
    }),
  )
  .handler(async ({ data, context }) => {
    const userId = context.mongoUser.id;
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const [profile, settingsDoc, stockDoc, walletDoc] = await Promise.all([
          db.collection("profiles").findOne({ id: userId }, { session }),
          db.collection("settings").findOne({ id: 1 }, { session }),
          db.collection("stocks").findOne({ id: data.stockId }, { session }),
          db.collection("wallets").findOne({ user_id: userId }, { session }),
        ]);
        if (profile?.["status"] !== "active") throw new Error("Account suspended");
        const settings = toSettings(settingsDoc);
        validateTradingControl(settings, data.side, data.quantity);
        if (!stockDoc) throw new Error("Stock not available");
        if (stockDoc["closed_at"]) throw new Error("This share is closed");
        if (!stockDoc["is_active"]) throw new Error("Trading in this share is halted");
        if (!walletDoc) throw new Error("Wallet not found");

        const stock = toStock(stockDoc);
        const totals = calcOrderTotals(
          stock.price,
          data.quantity,
          settings.commission_rate,
          data.side,
        );
        const oldBalance = Number(walletDoc["balance"]);
        const holdingDoc = await db
          .collection("holdings")
          .findOne({ user_id: userId, stock_id: data.stockId }, { session });
        const now = new Date();
        let balance = oldBalance;
        let realizedPl = 0;

        if (data.side === "buy") {
          if (oldBalance < totals.net) throw new Error("Insufficient balance");
          if ((stock.total_shares ?? 0) > 0) {
            const [heldRow] = await db
              .collection("holdings")
              .aggregate(
                [
                  { $match: { stock_id: data.stockId, quantity: { $gt: 0 } } },
                  { $group: { _id: null, quantity: { $sum: "$quantity" } } },
                ],
                { session },
              )
              .toArray();
            assertSharesLeft(stock.total_shares, Number(heldRow?.["quantity"] ?? 0), data.quantity);
          }
          balance = roundMoney(oldBalance - totals.net);
          const oldQuantity = Number(holdingDoc?.["quantity"] ?? 0);
          const oldAverage = Number(holdingDoc?.["avg_price"] ?? 0);
          const newQuantity = oldQuantity + data.quantity;
          const averagePrice = (oldAverage * oldQuantity + totals.net) / newQuantity;
          await db.collection("holdings").updateOne(
            { user_id: userId, stock_id: data.stockId },
            {
              $set: { quantity: newQuantity, avg_price: averagePrice, updated_at: now },
              $setOnInsert: { id: crypto.randomUUID(), user_id: userId, stock_id: data.stockId },
            },
            { upsert: true, session },
          );
        } else {
          const oldQuantity = Number(holdingDoc?.["quantity"] ?? 0);
          if (!holdingDoc || oldQuantity < data.quantity) throw new Error("Not enough shares");
          const averagePrice = Number(holdingDoc["avg_price"]);
          realizedPl = roundMoney(totals.net - averagePrice * data.quantity);
          balance = roundMoney(oldBalance + totals.net);
          await db
            .collection("holdings")
            .updateOne(
              { id: String(holdingDoc["id"]) },
              {
                $set: {
                  quantity: oldQuantity - data.quantity,
                  avg_price: oldQuantity === data.quantity ? 0 : averagePrice,
                  updated_at: now,
                },
              },
              { session },
            );
        }

        await db
          .collection("wallets")
          .updateOne({ user_id: userId }, { $set: { balance, updated_at: now } }, { session });
        const orderId = crypto.randomUUID();
        await db.collection("orders").insertOne(
          {
            id: orderId,
            user_id: userId,
            stock_id: data.stockId,
            side: data.side,
            quantity: data.quantity,
            price: stock.price,
            total: totals.gross,
            commission: totals.commission,
            realized_pl: realizedPl,
            status: "executed",
            created_at: now,
          },
          { session },
        );
        await db.collection("transactions").insertOne(
          {
            id: crypto.randomUUID(),
            user_id: userId,
            type: data.side,
            amount: data.side === "buy" ? -totals.net : totals.net,
            balance_after: balance,
            note: `${data.side === "buy" ? "Bought" : "Sold"} ${data.quantity} ${stock.symbol} @ ${stock.price} · Platform fee ${totals.commission.toFixed(2)} BDT`,
            created_at: now,
          },
          { session },
        );
        await db
          .collection("stocks")
          .updateOne({ id: data.stockId }, { $inc: { volume: data.quantity } }, { session });

        // Shares listed by an investor: the share price less the platform fee goes to that owner's Sell Balance.
        const ownerChange = calcOwnerBalanceChange(data.side, totals.gross, totals.commission);
        if (stock.owner_id && ownerChange !== 0) {
          const ownerWallet = await db
            .collection("wallets")
            .findOne({ user_id: stock.owner_id }, { session });
          const sellBalance = roundMoney(Number(ownerWallet?.["sell_balance"] ?? 0) + ownerChange);
          const sellEarned = roundMoney(Number(ownerWallet?.["sell_earned"] ?? 0) + ownerChange);
          await db.collection("wallets").updateOne(
            { user_id: stock.owner_id },
            {
              $set: { sell_balance: sellBalance, sell_earned: sellEarned, updated_at: now },
              $setOnInsert: { balance: 0 },
            },
            { upsert: true, session },
          );
          await db.collection("owner_transactions").insertOne(
            {
              id: crypto.randomUUID(),
              user_id: stock.owner_id,
              stock_id: data.stockId,
              order_id: orderId,
              type: "sale",
              quantity: data.quantity,
              amount: ownerChange,
              balance_after: sellBalance,
              note: `Received ${ownerChange.toFixed(2)} BDT from ${data.quantity} shares sold of ${stock.symbol} @ ${stock.price} · Platform fee ${totals.commission.toFixed(2)} BDT`,
              created_at: now,
            },
            { session },
          );
        }
        await addNotification(db, session, {
          userId,
          title: `${data.side === "buy" ? "Bought" : "Sold"} ${data.quantity} ${stock.symbol}`,
          body: `${data.side === "buy" ? "Paid" : "Received"} ${totals.net.toFixed(2)} BDT at ${stock.price} per share (fee ${totals.commission.toFixed(2)} BDT).`,
          link: "/portfolio",
        });
        return { id: orderId };
      },
    );
  });
