const OFFLINE = "Could not reach the server. Please try again.";

/** Sends JSON and always resolves. When ok is false, body.error is a message to show. */
export async function sendJson(url: string, method: string, payload?: object, offline = OFFLINE) {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: payload && JSON.stringify(payload),
    });
    return { ok: response.ok, body: await response.json() };
  } catch {
    return { ok: false, body: { error: offline } };
  }
}

/** Sends a form with a "file" field. With storage off, the file itself never leaves this device: only its name is sent. */
export async function sendForm(url: string, values: FormData, storageOn: boolean) {
  const file = values.get("file");
  if (file instanceof File && file.name) values.set("file_name", file.name);
  if (!storageOn || !(file instanceof File) || file.size === 0) values.delete("file");
  try {
    const response = await fetch(url, { method: "POST", body: values });
    return { ok: response.ok, body: await response.json() };
  } catch {
    return { ok: false, body: { error: OFFLINE } };
  }
}
