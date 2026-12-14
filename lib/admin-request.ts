import { getClientAuth } from "./firebase-client";

async function sendWithToken(path: string, init: RequestInit, token: string): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(path, { ...init, headers, cache: "no-store" });
}

export async function adminRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");

  let token = await user.getIdToken();
  let response = await sendWithToken(path, init, token);
  if (response.status === 401) {
    token = await user.getIdToken(true);
    response = await sendWithToken(path, init, token);
  }
  return response;
}
