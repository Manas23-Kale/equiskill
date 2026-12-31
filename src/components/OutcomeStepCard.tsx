/*
From Uiverse.io by Creatlydev - [https://uiverse.io/Creatlydev/dull-moose-30](https://uiverse.io/Creatlydev/dull-moose-30)
MIT License, Copyright (c) Creatlydev (Samir Yangua Ruiz)
*/
import type { LucideIcon } from "lucide-react";
import styles from "./OutcomeStepCard.module.css";

export interface OutcomeStep {
  /** Short code in the corner, such as "01" or "03 MO". */
  badge: string;
  title: string;
  text: string;
  icon: LucideIcon;
  footer: string;
}

export function OutcomeStepCard({ badge, title, text, icon: Icon, footer }: OutcomeStep) {
  return (
    <article className={styles["es-step-card"]}>
      <div className={styles["es-step-card__hero"]}>
        <div className={styles["es-step-card__hero-header"]}>
          <span className="font-mono text-sm tabular-nums">{badge}</span>
          <Icon aria-hidden="true" className="size-6" />
        </div>
        <h3 className={styles["es-step-card__title"]}>{title}</h3>
        <p className="text-sm">{text}</p>
      </div>
      <p className={styles["es-step-card__footer"]}>{footer}</p>
    </article>
  );
}
