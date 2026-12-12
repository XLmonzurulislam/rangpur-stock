import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMongoAuth } from "@/lib/mongo-auth-middleware";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";
import { toHolding, toOrder, toProfile, toStock, toStockRequest } from "@/lib/mongo-dto.server";
import { addNotification } from "@/lib/notifications.server";
import { assertOwnerAdmin, assertPending } from "@/lib/admin-owner-rules";
import { validateStockSupply } from "@/lib/stock-admin-rules";
export const adminSetStockPermission = createServerFn({ method: "POST" }).middleware([requireMongoAuth]).inputValidator(z.object({ userId: z.string().min(1), type: z.enum(["create", "edit"]), enabled: z.boolean() })).handler(async ({ data, context }) => {
  assertOwnerAdmin(context.mongoUser.isAdmin);
  return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
    const field = data.type === "create" ? "stock_create_credits" : "stock_edit_credits";
    const result = await db.collection("profiles").updateOne({ id: data.userId }, { $set: { [field]: data.enabled ? 1 : 0 } });
    if (!result.matchedCount) throw new Error("Account not found");
    if (data.enabled) await addNotification(db, undefined, { userId: data.userId, title: "Stock permission granted", body: `You can submit one ${data.type} request.`, link: "/company" });
    return { ok: true };
  });
});
export const adminSetNidVerified = createServerFn({ method: "POST" }).middleware([requireMongoAuth]).inputValidator(z.object({ userId: z.string().min(1), verified: z.boolean() })).handler(async ({ data, context }) => {
  assertOwnerAdmin(context.mongoUser.isAdmin);
  return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
    const profile = await db.collection("profiles").findOne({ id: data.userId });
    if (!profile || (data.verified && !profile["nid"])) throw new Error("NID information is required");
    await db.collection("profiles").updateOne({ id: data.userId, nid: profile["nid"] }, { $set: { nid_verified: data.verified } });
    return { ok: true };
  });
});
export const adminStockRequests = createServerFn({ method: "GET" }).middleware([requireMongoAuth]).handler(async ({ context }) => {
  assertOwnerAdmin(context.mongoUser.isAdmin);
  return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => ({ requests: (await db.collection("stock_requests").find({}).sort({ created_at: -1 }).limit(200).toArray()).map(toStockRequest) }));
});
export const adminReviewStockRequest = createServerFn({ method: "POST" }).middleware([requireMongoAuth]).inputValidator(z.object({ id: z.string().min(1), approve: z.boolean(), note: z.string().trim().max(500) })).handler(async ({ data, context }) => {
  assertOwnerAdmin(context.mongoUser.isAdmin);
  return withMongoTransaction(context.mongoUri, context.mongoDatabaseName, async (db, session) => {
    const request = await db.collection("stock_requests").findOne({ id: data.id }, { session });
    if (!request) throw new Error("Request not found"); assertPending(request["status"]);
    if (!data.approve && !data.note) throw new Error("Enter a rejection reason");
    const now = new Date(); let stockId = request["stock_id"] ? String(request["stock_id"]) : crypto.randomUUID();
    if (data.approve) {
      const fields = { name: String(request["name"]), sector: String(request["sector"]), price: Number(request["price"]), total_shares: Number(request["total_shares"]), face_value: Number(request["face_value"]), description: String(request["description"] ?? ""), updated_at: now };
      if (request["type"] === "create") {
        const exists = await db.collection("stocks").findOne({ symbol: request["symbol"] }, { session });
        if (exists) throw new Error("This symbol is already listed");
        await db.collection("stocks").insertOne({ id: stockId, symbol: request["symbol"], owner_id: request["user_id"], ...fields, category: "A", prev_close: fields.price, open_price: fields.price, high: fields.price, low: fields.price, capital: fields.price, capital_profit: 0, capital_loss: 0, volume: 0, is_active: true, created_at: now }, { session });
      } else {
        const stock = await db.collection("stocks").findOne({ id: stockId, owner_id: request["user_id"] }, { session });
        if (!stock || stock["closed_at"]) throw new Error("Share is missing or closed");
        const held = await db.collection("holdings").aggregate([{ $match: { stock_id: stockId, quantity: { $gt: 0 } } }, { $group: { _id: null, quantity: { $sum: "$quantity" } } }], { session }).toArray();
        validateStockSupply(fields.total_shares, Number(held[0]?.["quantity"] ?? 0));
        await db.collection("stocks").updateOne({ id: stockId }, { $set: { ...fields, high: Math.max(Number(stock["high"] ?? fields.price), fields.price), low: Math.min(Number(stock["low"] ?? fields.price), fields.price) } }, { session });
      }
      await db.collection("price_history").insertOne({ id: crypto.randomUUID(), stock_id: stockId, price: fields.price, recorded_at: now }, { session });
      await db.collection("stock_admin_history").insertOne({ id: crypto.randomUUID(), stock_id: stockId, admin_id: context.mongoUser.id, action: `owner_${request["type"]}_approved`, request_id: data.id, after: fields, created_at: now }, { session });
    }
    await db.collection("stock_requests").updateOne({ id: data.id, status: "pending" }, { $set: { status: data.approve ? "approved" : "rejected", stock_id: data.approve ? stockId : request["stock_id"], admin_note: data.note, reviewed_at: now } }, { session });
    await addNotification(db, session, { userId: String(request["user_id"]), title: `Stock request ${data.approve ? "approved" : "rejected"}`, body: `${request["symbol"]}: ${data.note || "Your share is now updated on the market."}`, link: "/company" });
    return { ok: true };
  });
});
export const adminMarketDetails = createServerFn({ method: "GET" }).middleware([requireMongoAuth]).inputValidator(z.object({ stockId: z.string().min(1), page: z.number().int().min(0).default(0) })).handler(async ({ data, context }) => {
  assertOwnerAdmin(context.mongoUser.isAdmin);
  return withMongoDb(context.mongoUri, context.mongoDatabaseName, async (db) => {
    const stockDoc = await db.collection("stocks").findOne({ id: data.stockId }); if (!stockDoc) throw new Error("Market not found");
    const [holdingDocs, orderDocs, historyDocs, orderCount, totals] = await Promise.all([
      db.collection("holdings").find({ stock_id: data.stockId, quantity: { $gt: 0 } }).sort({ quantity: -1 }).toArray(),
      db.collection("orders").find({ stock_id: data.stockId }).sort({ created_at: -1 }).skip(data.page * 50).limit(50).toArray(),
      db.collection("stock_admin_history").find({ stock_id: data.stockId }).sort({ created_at: -1 }).limit(50).toArray(),
      db.collection("orders").countDocuments({ stock_id: data.stockId }),
      db.collection("orders").aggregate([{ $match: { stock_id: data.stockId, status: "executed" } }, { $group: { _id: null, turnover: { $sum: "$total" }, fees: { $sum: "$commission" } } }]).toArray(),
    ]);
    const ids = [...new Set([...holdingDocs, ...orderDocs].map((d) => String(d["user_id"])))]; if (stockDoc["owner_id"]) ids.push(String(stockDoc["owner_id"]));
    const profiles = (await db.collection("profiles").find({ id: { $in: ids } }).toArray()).map(toProfile);
    return { stock: toStock(stockDoc), profiles, holdings: holdingDocs.map(toHolding), orders: orderDocs.map(toOrder), orderCount, turnover: Number(totals[0]?.["turnover"] ?? 0), fees: Number(totals[0]?.["fees"] ?? 0), history: historyDocs.map((h) => ({ id: String(h["id"]), action: String(h["action"] ?? "edit"), created_at: new Date(h["created_at"]).toISOString(), note: String(h["note"] ?? "") })) };
  });
});
