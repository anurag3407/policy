import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = {
  title: "Policy Desk",
  description: "Employee policy answers and private HR support.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
