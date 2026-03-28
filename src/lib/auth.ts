import { getIronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  isLoggedIn: boolean;
  loginAt?: number;
}

const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || "fallback-secret-at-least-32-characters-long",
  cookieName: "content-editor-session",
  cookieOptions: {
    secure: false, // Set to true when using HTTPS
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export function verifyPassword(password: string): boolean {
  return password === process.env.EDITOR_PASSWORD;
}
