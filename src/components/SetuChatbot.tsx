"use client";

import { MessageCircleQuestion, RotateCcw, SendHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale } from "@/i18n/LocaleContext";
import { askSetu, hideNumbers, setuAnswer, SETU_PROMPTS, type SetuPortal, type SetuTopic } from "@/lib/setuKnowledge";
import styles from "./SetuChatbot.module.css";

/** An answer is kept as its topic, so the whole conversation follows a change of language. */
type Message = { from: "visitor"; text: string } | { from: "setu"; topic: SetuTopic };
const START: Message[] = [{ from: "setu", topic: "greeting" }];

/** The guide in the corner of every page except the reviewer portal. It works in the browser alone: nothing typed is sent or saved. */
export function SetuChatbot() {
  const { locale, t } = useLocale();
  const pathname = usePathname();
  const area = /^\/(candidate|employer|admin)(?:\/|$)/.exec(pathname)?.[1] as SetuPortal | "admin" | undefined;
  const portal = area && area !== "admin" ? area : null;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(START);
  const [question, setQuestion] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  // Focus moves into the panel, not the text box, so a phone keyboard does not cover the answers.
  useEffect(() => {
    if (open) panel.current?.focus();
    else if (wasOpen.current) launcher.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // Shows the start of the newest exchange.
  useEffect(() => {
    const box = log.current;
    const newest = box?.querySelector<HTMLElement>("[data-newest]");
    if (box) box.scrollTop = newest ? newest.offsetTop - box.offsetTop - 8 : 0;
  }, [messages, open]);

  function add(text: string, topic: SetuTopic) {
    setMessages((before) => [...before, { from: "visitor", text }, { from: "setu", topic }]);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    add(hideNumbers(question.trim()), askSetu(question, portal));
    setQuestion("");
  }

  if (area === "admin") return null;
  return (
    <aside aria-label={t("setu.title")} className={styles["es-setu"]}>
      {!open && (
        <button ref={launcher} type="button" className={styles["es-setu__launcher"]} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <MessageCircleQuestion aria-hidden="true" className="size-5" />
          {t("setu.ask")}
        </button>
      )}
      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-labelledby="setu-title"
          aria-describedby="setu-about"
          tabIndex={-1}
          className={styles["es-setu__panel"]}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <div className={`on-navy ${styles["es-setu__header"]}`}>
            <h2 id="setu-title" className="flex-1 font-bold">{t("setu.title")}</h2>
            <button type="button" className={styles["es-setu__icon"]} aria-label={t("setu.reset")} title={t("setu.reset")} onClick={() => { setMessages(START); setQuestion(""); }}>
              <RotateCcw aria-hidden="true" className="size-5" />
            </button>
            <button type="button" className={styles["es-setu__icon"]} aria-label={t("setu.close")} title={t("setu.close")} onClick={() => setOpen(false)}>
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div ref={log} role="log" aria-label={t("setu.messages")} tabIndex={0} className={styles["es-setu__log"]}>
            {messages.map((message, index) => {
              if (message.from === "visitor") {
                return (
                  <p key={index} data-newest={index === messages.length - 2 || undefined} className={styles["es-setu__visitor"]}>
                    <span className="sr-only">{t("setu.you")}: </span>
                    {message.text}
                  </p>
                );
              }
              const { text, links } = setuAnswer(message.topic, locale, portal);
              return (
                <div key={index} className={styles["es-setu__answer"]}>
                  <p>{text}</p>
                  {links.length > 0 && (
                    <p className={styles["es-setu__links"]}>
                      {links.map(({ href, label }) => (
                        <Link
                          key={href}
                          href={href}
                          className="link font-semibold"
                          onClick={() => {
                            // On a phone the panel would hide the page that opens.
                            if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
                          }}
                        >
                          {t(label)}
                        </Link>
                      ))}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <ul aria-label={t("setu.quick")} className={styles["es-setu__prompts"]}>
            {SETU_PROMPTS[portal ?? "public"].map(({ label, topic }) => (
              <li key={label}>
                <button type="button" className={styles["es-setu__prompt"]} onClick={() => add(t(label), topic)}>{t(label)}</button>
              </li>
            ))}
          </ul>

          <form onSubmit={send} className={styles["es-setu__form"]}>
            <input
              className="field min-w-0 flex-1"
              aria-label={t("setu.input")}
              placeholder={t("setu.placeholder")}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={200}
              autoComplete="off"
              enterKeyHint="send"
            />
            <button type="submit" className="btn px-3" aria-label={t("setu.send")} title={t("setu.send")}>
              <SendHorizontal aria-hidden="true" className="size-5" />
            </button>
          </form>
          <p id="setu-about" className={styles["es-setu__about"]}>{t("setu.about")}</p>
        </div>
      )}
    </aside>
  );
}
