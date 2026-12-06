import { createServerFn } from "@tanstack/react-start";
import { withMongoDb } from "@/lib/mongodb.server";
import { toStock } from "@/lib/mongo-dto.server";

type MongoAnnouncement = {
  _id: unknown;
  title: string;
  body?: string | null;
  created_at: Date | string;
};

function toIsoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

export const getPublicMarketData = createServerFn({ method: "GET" }).handler(async () => {
  const mongoUri = process.env["MONGODB_URI"];
  if (!mongoUri) throw new Error("MongoDB is not configured");

  return withMongoDb(mongoUri, process.env["MONGODB_DB_NAME"] ?? "bazar_share", async (db) => {
    const [stocks, settings, announcements] = await Promise.all([
      db
        .collection("stocks")
        // Halted shares stay on the board (marked as halted); closed ones are gone for good.
        .find({ closed_at: { $exists: false } })
        .sort({ symbol: 1 })
        .limit(200)
        .toArray(),
      db.collection("settings").findOne(
        { id: 1 },
        { projection: { commission_rate: 1, market_open: 1, min_deposit: 1, deposit_instructions: 1 } },
      ),
      db
        .collection<MongoAnnouncement>("announcements")
        .find({})
        .sort({ created_at: -1 })
        .limit(5)
        .toArray(),
    ]);

    return {
      stocks: stocks.map(toStock),
      settings: {
        commission_rate: Number(settings?.["commission_rate"] ?? 0.005),
        market_open: Boolean(settings?.["market_open"] ?? true),
        min_deposit: Number(settings?.["min_deposit"] ?? 500),
        deposit_instructions: String(settings?.["deposit_instructions"] ?? ""),
      },
      announcements: announcements.map(({ _id, ...announcement }) => ({
        ...announcement,
        id: String(_id),
        created_at: toIsoDate(announcement.created_at),
      })),
    };
  });
});
