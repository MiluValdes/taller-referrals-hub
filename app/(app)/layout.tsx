import { TopBar } from "@/components/TopBar";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <TopBar email={user.email} />
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </>
  );
}
