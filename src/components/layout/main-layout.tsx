import { Sidebar } from "./sidebar";
import { AuthorBanner } from "./author-banner";

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <AuthorBanner />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-4 pt-20 lg:p-8 lg:pt-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
