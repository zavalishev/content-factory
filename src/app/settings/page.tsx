import { MainLayout } from "@/components/layout/main-layout";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <MainLayout>
      <SettingsClient />
    </MainLayout>
  );
}
