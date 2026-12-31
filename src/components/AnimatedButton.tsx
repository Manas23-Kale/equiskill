/*
From Uiverse.io by gharsh11032000 - https://uiverse.io/gharsh11032000/loud-chicken-53
MIT License, Copyright (c) gharsh11032000 (Harsh Gupta)
*/
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./AnimatedButton.module.css";

type Shared = {
  children: ReactNode;
  className?: string;
  /** "onDark" is for navy backgrounds, such as the header. */
  variant?: "default" | "onDark";
};
type AsLink = Shared & Omit<ComponentProps<typeof Link>, keyof Shared> & { type?: never; disabled?: never };
type AsButton = Shared & Omit<ComponentProps<"button">, keyof Shared> & { href?: undefined };

/** A call to action with a sliding arrow. It is a link when it has an href, and a button otherwise. */
export function AnimatedButton({ children, className = "", variant = "default", ...props }: AsLink | AsButton) {
  const classes = `${styles["es-anim-btn"]} ${variant === "onDark" ? styles["es-anim-btn--on-dark"] : ""} ${className}`;
  const content = (
    <>
      <Arrow className={styles["es-anim-btn__arr-2"]} />
      <span className={styles["es-anim-btn__text"]}>{children}</span>
      <span aria-hidden="true" className={styles["es-anim-btn__circle"]} />
      <Arrow className={styles["es-anim-btn__arr-1"]} />
    </>
  );
  if (props.href !== undefined) return <Link {...props} className={classes}>{content}</Link>;
  return <button type="button" {...props} className={classes}>{content}</button>;
}

function Arrow({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
    </svg>
  );
}
