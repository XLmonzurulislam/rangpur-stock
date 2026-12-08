export type Stock = {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  category: string;
  price: number;
  prev_close: number;
  open_price: number;
  high: number;
  low: number;
  volume: number;
  is_active: boolean;
  is_closed?: boolean;
  /** Investor who listed this share; empty for shares the admin listed. */
  owner_id?: string | null;
  /** 0 means no limit on how many shares investors can hold. */
  total_shares?: number;
  face_value?: number;
  description?: string;
  capital?: number;
  capital_profit?: number;
  capital_loss?: number;
  created_at: string;
  updated_at: string;
};

export type Settings = {
  id: number;
  commission_rate: number;
  market_open: boolean;
  min_deposit: number;
  deposit_instructions: string;
  buy_enabled?: boolean;
  sell_enabled?: boolean;
  withdrawals_enabled?: boolean;
  min_withdrawal?: number;
  max_order_quantity?: number;
  updated_at: string;
};

export type Announcement = { id: string; title: string; body: string; created_at: string };
export type Wallet = {
  user_id: string;
  balance: number;
  /** Money an owner received from investors buying their shares, not yet paid out. */
  sell_balance?: number;
  sell_earned?: number;
  updated_at: string;
};
export type PayoutSetup = {
  method: string;
  account_number: string;
  account_name: string;
  bank_name: string;
  branch: string;
  routing: string;
};
export type Holding = {
  id: string;
  user_id: string;
  stock_id: string;
  quantity: number;
  avg_price: number;
  updated_at: string;
};
export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  phone: string;
  bo_account: string;
  nid: string;
  address: string;
  avatar_url: string | null;
  status: string;
  created_at: string;
  stock_create_credits?: number;
  stock_edit_credits?: number;
  nid_verified?: boolean;
  payout?: PayoutSetup | null;
};
export type UserRole = { id: string; user_id: string; role: "admin" | "moderator" | "user" };
export type Order = {
  id: string;
  user_id: string;
  stock_id: string;
  side: string;
  quantity: number;
  price: number;
  total: number;
  commission: number;
  realized_pl: number;
  status: string;
  created_at: string;
};
export type Transaction = {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  balance_after: number;
  note: string;
  created_at: string;
};
export type FundRequest = {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  method: string;
  reference: string;
  status: string;
  admin_note: string;
  reviewed_at: string | null;
  created_at: string;
};
export type HoldingWithStock = Holding & {
  stocks: Pick<Stock, "symbol" | "name" | "price" | "category" | "is_active"> | null;
};
export type OrderWithStock = Order & { stocks: Pick<Stock, "symbol"> | null };
export type StockRequest = {
  id: string;
  user_id: string;
  type: "create" | "edit";
  stock_id: string | null;
  symbol: string;
  name: string;
  sector: string;
  price: number;
  total_shares: number;
  face_value: number;
  description: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
};
export type OwnerTransaction = {
  id: string;
  user_id: string;
  stock_id: string | null;
  type: string;
  amount: number;
  balance_after: number;
  note: string;
  created_at: string;
};
export type AppNotification = {
  id: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  created_at: string;
};
