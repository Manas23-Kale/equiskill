/*
From Uiverse.io by satyamchaudharydev - [https://uiverse.io/satyamchaudharydev/modern-sheep-10](https://uiverse.io/satyamchaudharydev/modern-sheep-10)
MIT License, Copyright (c) satyamchaudharydev (satyam)
*/
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./HeaderArrowButton.module.css";

type Shared = { children: ReactNode; className?: string; variant?: "primary" | "secondary" };
type AsLink = Shared & Omit<ComponentProps<typeof Link>, keyof Shared> & { type?: never; disabled?: never };
type AsButton = Shared & Omit<ComponentProps<"button">, keyof Shared> & { href?: undefined };

/** A small pill for the navy header, with an arrow that grows on hover. A link when it has an href, and a button otherwise. */
export function HeaderArrowButton({ children, className = "", variant = "primary", ...props }: AsLink | AsButton) {
  const classes = `${styles["es-arrow-btn"]} ${variant === "secondary" ? styles["es-arrow-btn--secondary"] : ""} ${className}`;
  const content = (
    <>
      {children}
      <span aria-hidden="true" className={styles["es-arrow-btn__arrow-wrapper"]}>
        <span className={styles["es-arrow-btn__arrow"]} />
      </span>
    </>
  );
  if (props.href !== undefined) return <Link {...props} className={classes}>{content}</Link>;
  return <button type="button" {...props} className={classes}>{content}</button>;
}
