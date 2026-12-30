import "./globals.css";
import Navigation from "./navigation";
export const metadata = {
  title: "ManaTrip",
  description:
    "Discover destinations, plan routes and track group expenses with ManaTrip.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem('mana.theme')||'light'}catch{}`,
          }}
        />
        <Navigation>{children}</Navigation>
      </body>
    </html>
  );
}
