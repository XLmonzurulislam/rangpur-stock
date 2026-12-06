import { queryOptions } from "@tanstack/react-query";
import { getPublicAnnouncements, getPublicMarketData } from "@/lib/market.functions";

export const publicMarketQueryOptions = queryOptions({
  queryKey: ["public-market"],
  queryFn: () => getPublicMarketData(),
  staleTime: 15_000,
});

export const publicNewsQueryOptions = queryOptions({
  queryKey: ["public-market", "news"],
  queryFn: () => getPublicAnnouncements(),
  staleTime: 30_000,
});
