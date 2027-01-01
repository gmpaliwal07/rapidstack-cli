import cors from "cors"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import { config } from "./config.js"

const limit = (requests: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: requests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later" },
  })

export const security = [helmet(), cors({ origin: config.allowedOrigins, credentials: true }), limit(300)]
//? auth

/** Slows down password guessing. */
export const loginLimit = limit(20)
//?
