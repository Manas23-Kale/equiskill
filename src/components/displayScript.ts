import { LOCALES, LOCALE_STORAGE_KEY } from "@/i18n/locales";

export const DISPLAY_STORAGE_KEY = "equiskill-display";

/** Runs in <head> before first paint, so saved display settings never flash. */
export const DISPLAY_SCRIPT = `try{var r=document.documentElement,l=localStorage.getItem("${LOCALE_STORAGE_KEY}");if(${JSON.stringify(LOCALES)}.indexOf(l)>0)r.lang=l;var d=JSON.parse(localStorage.getItem("${DISPLAY_STORAGE_KEY}")||"{}");["textSize","contrast"].forEach(function(k){if(d[k])r.dataset[k]=d[k]})}catch(e){}`;
