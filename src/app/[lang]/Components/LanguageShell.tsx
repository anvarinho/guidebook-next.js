"use client";
import Recent from './Recent';

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import styles from "../page.module.css";
import FlagSun from "./FlagSun";
import sunStyles from "./FlagSun.module.css";
import PlaceScrollReset from "./PlaceScrollReset";
import RouteLoader from "./RouteLoader";
import PrepareNavigation from "./PrepareNavigation";
import CardTilt from "./motion/CardTilt";
import ScrollMotion from "./motion/ScrollMotion";

export default function LanguageShell({ children, navbar, footer, controls, loadingLabel }: {
  children: ReactNode; navbar: ReactNode; footer: ReactNode; controls: ReactNode; loadingLabel: string;
}) {
  const segment = useSelectedLayoutSegment();
  const showSun = segment === "destination-pages" || segment === "places" || segment === "tours" || segment === "articles" || segment === "about";
  if (segment === "manas-airport-transfers" || segment === "contact") return <>{children}</>;
  return <main className={styles.main} data-page={segment === "manas" ? "manas" : undefined}>
    <Recent/>
    <PlaceScrollReset />
    {navbar}
    <section className={[styles.section, showSun && sunStyles.page, segment === "about" && sunStyles.aboutPage].filter(Boolean).join(" ")}
      data-motion-page={showSun || undefined}>
      {showSun && <><FlagSun /><ScrollMotion /><CardTilt /></>}
      {children}
    </section>
    {footer}
    {controls}
    {showSun && <RouteLoader label={loadingLabel} />}
    <PrepareNavigation />
  </main>;
}
