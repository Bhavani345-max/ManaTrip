import "./globals.css";
import Navigation from "./navigation";
export const metadata = {
  title: "ManaTrip Budget",
  description: "Plan your trip and keep track of every rupee.",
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
