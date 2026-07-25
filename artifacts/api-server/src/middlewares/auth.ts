import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthUser {
  id: number;
  username: string;
  role: string;
}

// Augment Express Request type
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      currentUser?: AuthUser;
    }
  }
}

/** Reads the signed cookie and attaches currentUser to every request */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const raw = req.signedCookies?.uid;
    if (raw) {
      const uid = Number(raw);
      if (!isNaN(uid)) {
        const [user] = await db.select().from(usersTable).where(eq(usersTable.id, uid));
        if (user) {
          req.currentUser = { id: user.id, username: user.username, role: user.role };
        }
      }
    }
  } catch {
    // ignore — treat as unauthenticated
  }
  next();
}

/** Returns 401 if the request has no authenticated user */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({ error: "Unauthorized — please log in" });
    return;
  }
  next();
}

/** Returns 403 if the user is the guest/demo account (read-only) */
export function requireNotGuest(req: Request, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({ error: "Unauthorized — please log in" });
    return;
  }
  if (req.currentUser.role === "guest") {
    res.status(403).json({ error: "Demo mode is read-only" });
    return;
  }
  next();
}
