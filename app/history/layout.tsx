import "@/app/analytics.css";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="analytics mx-auto w-full max-w-6xl px-4 py-10">{children}</div>;
}
