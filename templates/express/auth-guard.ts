import type { RequestHandler } from "express"
import { authenticate, type PublicUser } from "./service.js"

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser
    }
  }
}

/** Use on routes that need a signed-in user. Sets req.user. */
export const requireUser: RequestHandler = async (req, res, next) => {
  req.user = await authenticate(req.headers.authorization)
  if (!req.user) {
    res.status(401).json({ error: "Sign in first" })
    return
  }
  next()
}
