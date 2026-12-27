export const DISPLAY_STORAGE_KEY = "equiskill-display";

/** Runs in <head> before first paint, so saved display settings never flash. */
export const DISPLAY_SCRIPT = `try{var d=JSON.parse(localStorage.getItem("${DISPLAY_STORAGE_KEY}")||"{}");["textSize","contrast"].forEach(function(k){if(d[k])document.documentElement.dataset[k]=d[k]})}catch(e){}`;
