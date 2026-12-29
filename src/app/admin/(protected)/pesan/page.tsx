import { getAdminContactMessages } from "@/lib/queries/admin-queries";
import { MessagesManager } from "@/components/admin/MessagesManager";

export const metadata = {
  title: "Pesan Kontak",
};

export default async function AdminMessagesPage() {
  const messages = await getAdminContactMessages();
  return <MessagesManager messages={messages} />;
}
