import type { Document } from "mongodb";
import type {
  Announcement,
  AppNotification,
  FundRequest,
  Holding,
  Order,
  OwnerTransaction,
  PayoutSetup,
  Profile,
  Settings,
  Stock,
  StockRequest,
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
    owner_id: doc["owner_id"] == null ? null : text(doc["owner_id"]),
    total_shares: money(doc["total_shares"]),
    face_value: money(doc["face_value"]),
    description: text(doc["description"]),
    capital: money(doc["capital"] ?? doc["price"]),
    capital_profit: money(doc["capital_profit"]),
    capital_loss: money(doc["capital_loss"]),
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
    sell_balance: money(doc?.["sell_balance"]),
    sell_earned: money(doc?.["sell_earned"]),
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
    stock_create_credits: money(doc["stock_create_credits"]),
    stock_edit_credits: money(doc["stock_edit_credits"]),
    nid_verified: Boolean(doc["nid_verified"]),
    payout: toPayoutSetup(doc["payout"]),
  };
}

export function toPayoutSetup(value: unknown): PayoutSetup | null {
  if (!value || typeof value !== "object") return null;
  const doc = value as Document;
  if (!text(doc["method"]) || !text(doc["account_number"])) return null;
  return {
    method: text(doc["method"]),
    account_number: text(doc["account_number"]),
    account_name: text(doc["account_name"]),
    bank_name: text(doc["bank_name"]),
    branch: text(doc["branch"]),
    routing: text(doc["routing"]),
  };
}

export function toStockRequest(doc: Document): StockRequest {
  const status = text(doc["status"]);
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    type: doc["type"] === "edit" ? "edit" : "create",
    stock_id: doc["stock_id"] == null ? null : text(doc["stock_id"]),
    symbol: text(doc["symbol"]),
    name: text(doc["name"]),
    sector: text(doc["sector"]),
    price: money(doc["price"]),
    total_shares: money(doc["total_shares"]),
    face_value: money(doc["face_value"]),
    description: text(doc["description"]),
    status: status === "approved" || status === "rejected" ? status : "pending",
    admin_note: text(doc["admin_note"]),
    created_at: isoDate(doc["created_at"]),
    reviewed_at: doc["reviewed_at"] ? isoDate(doc["reviewed_at"]) : null,
  };
}

export function toOwnerTransaction(doc: Document): OwnerTransaction {
  return {
    id: text(doc["id"]),
    user_id: text(doc["user_id"]),
    stock_id: doc["stock_id"] == null ? null : text(doc["stock_id"]),
    type: text(doc["type"]),
    amount: money(doc["amount"]),
    balance_after: money(doc["balance_after"]),
    note: text(doc["note"]),
    created_at: isoDate(doc["created_at"]),
  };
}

export function toNotification(doc: Document): AppNotification {
  return {
    id: text(doc["id"]),
    title: text(doc["title"]),
    body: text(doc["body"]),
    link: text(doc["link"]),
    read: Boolean(doc["read"]),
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
