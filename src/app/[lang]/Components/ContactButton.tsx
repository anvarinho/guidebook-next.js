"use client";
import React, { useState, useEffect } from "react";
import styles from "./controls.module.css";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ContactButtonCopy } from "./contact-button-labels";
import Image from "next/image";
import { onScrollFrame } from "./motion/scroll";

const ContactButton: React.FC<{ copy: ContactButtonCopy }> = ({ copy }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();
  const phone = (process.env.NEXT_PUBLIC_PHONE_NUMBER ?? '').replace(/\D/g, '');
  const isManas = pathname.split("/")[2] === "manas";

  useEffect(() => {
    if (isManas) return;
    // Show the button once the visitor has scrolled past the top of the page.
    return onScrollFrame(scrollY => setIsScrolled(scrollY > 100));
  }, [isManas]);

  if (isManas || !phone) return null;

  return (
    <div className={`${styles.contactBtn} ${isScrolled ? "" : styles.active}`}>
      <div className={styles.contactBox}>
        {pathname.includes("/tours/") ? (
          <h4>{copy.book}</h4>
        ) : (
          <h4>{copy.ask}</h4>
        )}
        {pathname.includes("/tours/") ? (
          <Link
            href={`https://wa.me/${phone}?text=${encodeURIComponent(`https://central-asia.live${pathname} ${copy.book}`)}`}
            title={`WhatsApp · ${copy.book}`}
            target="_blank"
          >
            <Image src={"/whatsapp.png"} width={50} height={50} alt="" />
          </Link>
        ) : (
          <Link
            href={`https://wa.me/${phone}`}
            title={`WhatsApp · ${copy.ask}`}
            target="_blank"
          >
            <Image src={"/whatsapp.png"} width={50} height={50} alt="" />
          </Link>
        )}
      </div>
    </div>
  );
};

export default ContactButton;
