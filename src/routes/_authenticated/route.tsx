import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { authUserOptions } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    // Server functions enforce access; this guard only decides where to send the visitor,
    // so a recent positive answer is reused. A cached "signed out" is always re-checked.
    let user = await context.queryClient.ensureQueryData(authUserOptions);
    if (!user) user = await context.queryClient.fetchQuery({ ...authUserOptions, staleTime: 0 });
    if (!user) {
      throw redirect({ to: "/auth" });
    }
    return { user };
  },
  component: () => <Outlet />,
});
