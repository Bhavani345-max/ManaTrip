"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LogOut,
  Map,
  Compass,
  LayoutDashboard,
  ChartNoAxesCombined,
  FileText,
  Plus,
  Menu,
  X,
  PlayCircle,
} from "lucide-react";
import { Theme } from "./theme";
import { useEffect, useRef, useState } from "react";
import "./workspace.css";
const sections = [
  ["/", "Dashboard", LayoutDashboard],
  ["/trips", "My trips", Map],
  ["/new", "Create trip", Plus],
  ["/explore", "Explore", Compass],
  ["/analytics", "Analytics", ChartNoAxesCombined],
  ["/reports", "Reports", FileText],
] as const;
export default function Navigation({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname(),
    drawer = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const refresh = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, []);
  useEffect(() => {
    drawer.current?.close();
  }, [path]);
  async function logout() {
    setBusy(true);
    const result = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => null);
    if (result?.ok) {
      window.location.replace("/login");
      return;
    }
    setBusy(false);
    window.alert("Couldn't sign out. Please try again.");
  }
  const brand = (
    <Link href="/" className="brand" onClick={() => drawer.current?.close()}>
      <Image src="/icon.svg" alt="" width={40} height={40} unoptimized />
      ManaTrip
    </Link>
  );
  if (path === "/login" || path === "/demo")
    return (
      <>
        <header>
          <div className="wrap flex items-center justify-between py-4">
            {brand}
            <div className="flex gap-4 items-center">
              {path === "/demo" && (
                <Link href="/" className="action">
                  Open ManaTrip
                </Link>
              )}
              <Theme />
            </div>
          </div>
        </header>
        <main className="wrap py-6 sm:py-10">{children}</main>
      </>
    );
  const active = path.startsWith("/trips/") ? "/trips" : path;
  const links = (
    <div className="rail">
      <div className="flex items-center justify-between">
        {brand}
        <button
          className="mobile"
          aria-label="Close menu"
          onClick={() => drawer.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Main">
        {sections.map(([href, label, Icon], i) => (
          <div key={href}>
            {(i === 0 || i === 4) && (
              <div className="railTitle">{i ? "Budget" : "Workspace"}</div>
            )}
            <Link
              aria-current={active === href ? "page" : undefined}
              href={href}
              onClick={() => drawer.current?.close()}
            >
              <Icon size={19} />
              {label}
            </Link>
          </div>
        ))}
      </nav>
      <div className="mt-auto">
        <Link className="railLink" href="/demo">
          <PlayCircle size={18} />
          Try demo
        </Link>
        <button className="railLink" disabled={busy} onClick={logout}>
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </div>
  );
  return (
    <div className="workspace">
      <aside>{links}</aside>
      <dialog
        className="drawer"
        ref={drawer}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        {links}
      </dialog>
      <div className="workBody">
        <header className="workTop">
          <div className="wrap">
            <button
              className="mobile plain"
              aria-label="Open menu"
              onClick={() => drawer.current?.showModal()}
            >
              <Menu size={23} />
            </button>
            <strong className="mobile">ManaTrip</strong>
            <div className="desktop muted text-sm">
              ManaTrip <span className="mx-2">/</span>{" "}
              <b>{sections.find((s) => s[0] === active)?.[1]}</b>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <Theme />
              {path !== "/new" && (
                <Link href="/new" className="cta">
                  <Plus size={17} />
                  New trip
                </Link>
              )}
            </div>
          </div>
        </header>
        <main className="wrap py-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
