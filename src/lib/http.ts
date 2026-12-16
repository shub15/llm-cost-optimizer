export type BodyResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; tooLarge: boolean };

/** Read a JSON body with a hard size limit (characters). */
export async function readJsonBody(request: Request, maxChars: number): Promise<BodyResult> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxChars) {
    return { ok: false, error: "Request body is too large.", tooLarge: true };
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, error: "Could not read the request body.", tooLarge: false };
  }
  if (text.length > maxChars) {
    return { ok: false, error: "Request body is too large.", tooLarge: true };
  }
  if (text.trim().length === 0) {
    return { ok: false, error: "Request body is empty.", tooLarge: false };
  }
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "Request body is not valid JSON.", tooLarge: false };
  }
}
