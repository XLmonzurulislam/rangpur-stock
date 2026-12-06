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
export type Wallet = { user_id: string; balance: number; updated_at: string };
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
