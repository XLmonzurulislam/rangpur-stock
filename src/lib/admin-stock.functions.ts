import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoTransaction } from "@/lib/mongodb.server";
import { calcMarketAdjustment } from "@/lib/stock-admin-rules";

export const adminAdjustMongoMarket = createServerFn({ method: "POST" })
  .middleware([requireMongoAuth])
  .inputValidator(
    z.object({
      stockId: z.string().min(1),
      capital: z.number().positive().max(10_000_000),
      profit: z.number().nonnegative().max(10_000_000),
      loss: z.number().nonnegative().max(10_000_000),
      expectedPrice: z.number().positive(),
      expectedUpdatedAt: z.string(),
      note: z.string().trim().max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!context.mongoUser.isAdmin) throw new Error("Admin access required");
    return withMongoTransaction(
      context.mongoUri,
      context.mongoDatabaseName,
      async (db, session) => {
        const stock = await db.collection("stocks").findOne({ id: data.stockId }, { session });
        if (!stock) throw new Error("Stock not found");
        if (stock["closed_at"]) throw new Error("Closed markets cannot be adjusted");
        const price = Number(stock["price"]);
        const updatedAt =
          stock["updated_at"] instanceof Date
            ? stock["updated_at"].toISOString()
            : String(stock["updated_at"] ?? "");
        if (price !== data.expectedPrice || updatedAt !== data.expectedUpdatedAt)
          throw new Error("Market changed. Refresh and try again.");
        const capital = Number(stock["capital"] ?? price);
        const result = calcMarketAdjustment(price, capital, data.capital, data.profit, data.loss);
        const now = new Date();
        const changes = {
          capital: result.capital,
          price: result.price,
          capital_profit: Number((Number(stock["capital_profit"] ?? 0) + data.profit).toFixed(2)),
          capital_loss: Number((Number(stock["capital_loss"] ?? 0) + data.loss).toFixed(2)),
          high: Math.max(Number(stock["high"] ?? price), result.price),
          low: Math.min(Number(stock["low"] ?? price), result.price),
          updated_at: now,
        };
        await db
          .collection("stocks")
          .updateOne({ id: data.stockId }, { $set: changes }, { session });
        await db
          .collection("price_history")
          .insertOne({ stock_id: data.stockId, price: result.price, created_at: now }, { session });
        await db.collection("stock_admin_history").insertOne(
          {
            id: crypto.randomUUID(),
            stock_id: data.stockId,
            admin_id: context.mongoUser.id,
            action: "capital_adjustment",
            before: { capital, price },
            after: changes,
            profit: data.profit,
            loss: data.loss,
            note: data.note,
            created_at: now,
          },
          { session },
        );
        return result;
      },
    );
  });
