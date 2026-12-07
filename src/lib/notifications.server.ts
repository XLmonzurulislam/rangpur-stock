import type { ClientSession, Db } from "mongodb";

type NewNotification = { userId: string; title: string; body: string; link?: string };

/** Adds a notice to an investor's bell; pass the session to keep it inside a transaction. */
export async function addNotification(
  db: Db,
  session: ClientSession | undefined,
  notification: NewNotification,
) {
  await db.collection("notifications").insertOne(
    {
      id: crypto.randomUUID(),
      user_id: notification.userId,
      title: notification.title,
      body: notification.body,
      link: notification.link ?? "",
      read: false,
      created_at: new Date(),
    },
    session ? { session } : {},
  );
}
