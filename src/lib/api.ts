/** Sends JSON and always resolves. When ok is false, body.error is a message to show. */
export async function sendJson(url: string, method: string, payload?: object) {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: payload && JSON.stringify(payload),
    });
    return { ok: response.ok, body: await response.json() };
  } catch {
    return { ok: false, body: { error: "Could not reach the server. Please try again." } };
  }
}
