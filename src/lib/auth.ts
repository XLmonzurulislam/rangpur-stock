import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { getCurrentMongoUser, signOutMongo } from "@/lib/auth.functions";

export function useAuthSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: user = null, isFetched } = useQuery({
    queryKey: ["mongo-auth-user"],
    staleTime: 30_000,
    queryFn: async () => (await getCurrentMongoUser()) ?? null,
  });

  const isAdmin = Boolean(user?.isAdmin);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOutMongo();
    await navigate({ to: "/auth", replace: true });
  }

  return { user, ready: isFetched, isAdmin, signOut };
}
