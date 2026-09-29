import { ArrowLeftRight, BarChart3, Building2, CreditCard, Landmark, LayoutGrid, LineChart, Settings } from "lucide-react";

export const NAV = [
  { href: "/", label: "Overview", icon: LayoutGrid, key: "g o" },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, key: "g t" },
  { href: "/investments", label: "Investments", icon: LineChart, key: "g i" },
  { href: "/assets", label: "Assets", icon: Building2, key: "g a" },
  { href: "/liabilities", label: "Liabilities", icon: CreditCard, key: "g l" },
  { href: "/analytics", label: "Analytics", icon: BarChart3, key: "g n" },
  { href: "/accounts", label: "Accounts", icon: Landmark, key: "g c" },
  { href: "/settings", label: "Settings", icon: Settings, key: "g s" },
] as const;
