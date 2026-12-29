// Lets Node run the real route handlers in tests: resolves "@/..." and swaps the parts that need a server.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const STAND_INS = {
  "server-only": "export {};",
  "next/server": "export const after = (task) => { globalThis.afterTasks.push(task); }; export const connection = async () => {};",
  "next/headers": "export const cookies = async () => globalThis.cookieJar;",
  "next/navigation": "export const redirect = () => { throw new Error('redirect'); };",
  twilio: "export default (...account) => globalThis.fakeTwilio(...account);",
  "@/lib/supabaseAdmin": "export const supabaseAdmin = globalThis.fakeSupabase;",
};

registerHooks({
  resolve(name, context, next) {
    if (name in STAND_INS) return { url: `data:text/javascript,${encodeURIComponent(STAND_INS[name])}`, shortCircuit: true };
    const file = name.startsWith("@/")
      ? pathToFileURL(`${process.cwd()}/src/${name.slice(2)}.ts`)
      : name.startsWith(".") && context.parentURL?.endsWith(".ts") && new URL(`${name}.ts`, context.parentURL);
    if (file && existsSync(file)) return next(file.href, context);
    return next(name, context);
  },
});
