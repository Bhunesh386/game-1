import "@fontsource/vt323/400.css";
import "@fontsource/silkscreen/400.css";
import "./style.css";
export const metadata = { title: "Common Floor · Virtual office" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
