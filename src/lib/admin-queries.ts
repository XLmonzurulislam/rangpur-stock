import { queryOptions } from "@tanstack/react-query";
import { getMongoAdminData, getMongoAdminReport } from "@/lib/admin.functions";
export const adminDataOptions = queryOptions({
  queryKey: ["admin-data"],
  queryFn: () => getMongoAdminData(),
  staleTime: 60_000,
});
export const adminReportOptions = queryOptions({
  queryKey: ["admin-report"],
  queryFn: () => getMongoAdminReport(),
  staleTime: 60_000,
});

