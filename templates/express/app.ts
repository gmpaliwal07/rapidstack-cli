import express, { type ErrorRequestHandler } from "express"
import { logger } from "./logger.js"
//? security
import { config } from "./config.js"
import { security } from "./security.js"
//?
//? auth
import { authRoutes } from "./auth/routes.js"
//?

export const app = express()
app.disable("x-powered-by")
//? security
app.set("trust proxy", config.trustedProxies)
app.use(security)
//?
app.use(express.json({ limit: "1mb" }))

app.get("/health", (_req, res) => {
  res.json({ status: "ok" })
})
//? auth
app.use("/auth", authRoutes)
//?

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" })
})

const handleError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error)
  const status = error.status >= 400 && error.status < 500 ? error.status : 500
  if (status === 500) logger.error({ err: error, method: req.method, path: req.path }, "Request failed")
  // Details of unexpected errors stay in the log.
  res.status(status).json({ error: status === 500 ? "Internal server error" : error.message })
}
app.use(handleError)
