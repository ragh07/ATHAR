import type { Request, Response } from "express";
import { parse } from "cookie";
import { SignJWT, jwtVerify } from "jose";
import { COOKIE_NAME } from "../../shared/const";
import type { StaffSession } from "../../shared/athar";
import { sdk } from "../_core/sdk";
import { ENV } from "../_core/env";
import { getSessionCookieOptions } from "../_core/cookies";
import { ApiError } from "./rules";

const DEMO_COOKIE = "athar_demo";
const DEMO: StaffSession = { id: 0, name: "عرض تجريبي — قراءة فقط", role: "demo" };
const demoKey = () => {
  if (!ENV.cookieSecret) throw new ApiError(503, "خدمة الجلسات غير متاحة حاليًا");
  return new TextEncoder().encode(ENV.cookieSecret);
};
export async function sessionFor(req: Request): Promise<StaffSession | null> {
  const cookies = parse(req.headers.cookie || "");
  if (cookies[DEMO_COOKIE]) {
    try {
      const { payload } = await jwtVerify(cookies[DEMO_COOKIE], demoKey(), { algorithms: ["HS256"], audience: "athar-demo", issuer: ENV.appId });
      if (payload.demo === true) return { ...DEMO };
    } catch { /* Invalid demo never grants access. */ }
  }
  if (!cookies[COOKIE_NAME] && !req.headers.authorization?.startsWith("Bearer ")) return null;
  try {
    const user = await sdk.authenticateRequest(req);
    if (user.isCron) return null;
    const role = ENV.ownerOpenId && user.openId === ENV.ownerOpenId ? "admin" : user.role;
    if (role !== "admin" && role !== "staff") return null;
    return { id: user.id, name: user.name || "فريق أثر", role, ...(user.email ? { email: user.email } : {}) };
  } catch { return null; }
}
export async function beginDemo(req: Request, res: Response): Promise<StaffSession> {
  // Separate, signed demo indicator: never creates a user or Manus login cookie.
  const token = await new SignJWT({ demo: true }).setProtectedHeader({ alg: "HS256" }).setAudience("athar-demo").setIssuer(ENV.appId).setIssuedAt().setExpirationTime("4h").sign(demoKey());
  res.cookie(DEMO_COOKIE, token, { ...getSessionCookieOptions(req), maxAge: 4 * 3_600_000 });
  return { ...DEMO };
}
export function logout(req: Request, res: Response) {
  const opts = getSessionCookieOptions(req);
  res.clearCookie(DEMO_COOKIE, opts);
  res.clearCookie(COOKIE_NAME, opts);
}
export function assertRead(session: StaffSession | null): asserts session is StaffSession {
  if (!session) throw new ApiError(401, "يرجى تسجيل الدخول بحساب موظف معتمد أو اختيار العرض للقراءة فقط");
}
export function guardOrigin(req: Request) {
  const origin = req.get("origin");
  if (req.get("sec-fetch-site") === "cross-site") throw new ApiError(403, "الطلب من مصدر خارجي غير مسموح");
  if (!origin) return; // Non-browser authenticated API clients have no ambient cookie CSRF.
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  try {
    if (new URL(origin).host !== host) throw new Error("Origin mismatch");
  } catch { throw new ApiError(403, "مصدر الطلب غير مسموح"); }
}
