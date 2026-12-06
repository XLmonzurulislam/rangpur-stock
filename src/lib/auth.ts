import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { getCurrentMongoUser, signOutMongo } from "@/lib/auth.functions";

/** Shared by the header and the route guards so signed-in pages do not re-check on every click. */
export const authUserOptions = queryOptions({
  queryKey: ["mongo-auth-user"],
  staleTime: 60_000,
  queryFn: async () => (await getCurrentMongoUser()) ?? null,
});

export function useAuthSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: user = null, isFetched } = useQuery(authUserOptions);

  const isAdmin = Boolean(user?.isAdmin);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOutMongo();
    await navigate({ to: "/auth", replace: true });
  }

  return { user, ready: isFetched, isAdmin, signOut };
}
