import type { Document } from "mongodb";
import type {
  Announcement,
  FundRequest,
  Holding,
  Order,
  Profile,
  Settings,
  Stock,
  Transaction,
  UserRole,
  Wallet,
} from "@/lib/app-types";

export function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : "";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function money(value: unknown): number {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
}

export function toStock(doc: Document): Stock {
  return {
    id: text(doc["id"]),
    symbol: text(doc["symbol"]),
    name: text(doc["name"]),
    sector: text(doc["sector"]),
    category: text(doc["category"]),
    price: money(doc["price"]),
    prev_close: money(doc["prev_close"]),
    open_price: money(doc["open_price"]),
    high: money(doc["high"]),
    low: money(doc["low"]),
    volume: money(doc["volume"]),
    is_active: Boolean(doc["is_active"]),
    is_closed: Boolean(doc["closed_at"]),
    created_at: isoDate(doc["created_at"]),
    updated_at: isoDate(doc["updated_at"]),
  };
}

export function toSettings(doc: Document | null): Settings {
  return {
    id: 1,
    commission_rate: money(doc?.["commission_rate"] ?? 0.005),
    market_open: Boolean(doc?.["market_open"] ?? true),
    min_deposit: money(doc?.["min_deposit"] ?? 500),
    deposit_instructions: text(doc?.["deposit_instructions"]),
    buy_enabled: Boolean(doc?.["buy_enabled"] ?? true),
    sell_enabled: Boolean(doc?.["sell_enabled"] ?? true),
    withdrawals_enabled: Boolean(doc?.["withdrawals_enabled"] ?? true),
    min_withdrawal: money(doc?.["min_withdrawal"] ?? 0),
    max_order_quantity: money(doc?.["max_order_quantity"] ?? 1_000_000),
    updated_at: isoDate(doc?.["updated_at"]),
  };
}

export function toAnnouncement(doc: Document): Announcement {
  return {
    id: text(doc["id"]),
    title: text(doc["title"]),
    body: text(doc["body"]),
    created_at: isoDate(doc["created_at"]),
  };
}

export function toWallet(doc: Document | null, userId: string): Wallet {
  return {
    user_id: userId,
    balance: money(doc?.["balance"]),
    updated_at: isoDate(doc?.["updated_at"]),
  };
}

export function toHolding(doc: Document): Holding {
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    stock_id: text(doc["stock_id"]),
    quantity: money(doc["quantity"]),
    avg_price: money(doc["avg_price"]),
    updated_at: isoDate(doc["updated_at"]),
  };
}

export function toProfile(doc: Document): Profile {
  return {
    id: text(doc["id"]),
    email: doc["email"] == null ? null : text(doc["email"]),
    full_name: text(doc["full_name"]),
    phone: text(doc["phone"]),
    bo_account: text(doc["bo_account"]),
    nid: text(doc["nid"]),
    address: text(doc["address"]),
    avatar_url: doc["avatar_url"] == null ? null : text(doc["avatar_url"]),
    status: text(doc["status"]),
    created_at: isoDate(doc["created_at"]),
  };
}

export function toUserRole(doc: Document): UserRole {
  const role = text(doc["role"]);
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    role: role === "admin" || role === "moderator" ? role : "user",
  };
}

export function toOrder(doc: Document): Order {
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    stock_id: text(doc["stock_id"]),
    side: text(doc["side"]),
    quantity: money(doc["quantity"]),
    price: money(doc["price"]),
    total: money(doc["total"]),
    commission: money(doc["commission"]),
    realized_pl: money(doc["realized_pl"]),
    status: text(doc["status"]),
    created_at: isoDate(doc["created_at"]),
  };
}

export function toTransaction(doc: Document): Transaction {
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    type: text(doc["type"]),
    amount: money(doc["amount"]),
    balance_after: money(doc["balance_after"]),
    note: text(doc["note"]),
    created_at: isoDate(doc["created_at"]),
  };
}

export function toFundRequest(doc: Document): FundRequest {
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    type: text(doc["type"]),
    amount: money(doc["amount"]),
    method: text(doc["method"]),
    reference: text(doc["reference"]),
    status: text(doc["status"]),
    admin_note: text(doc["admin_note"]),
    reviewed_at: doc["reviewed_at"] ? isoDate(doc["reviewed_at"]) : null,
    created_at: isoDate(doc["created_at"]),
  };
}
