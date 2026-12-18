import { Tabs } from "@/components/app/tabs";
import { appText } from "@/data/content";

const { tabs } = appText.plan;

export const SettingsTabs = () => (
  <Tabs
    label={tabs.label}
    items={[
      { href: "/dashboard/settings", label: tabs.payments },
      { href: "/dashboard/settings/plan", label: tabs.plan },
      { href: "/dashboard/settings/account", label: appText.account.tab },
    ]}
  />
);
