import cors from "@fastify/cors"
import helmet from "@fastify/helmet"
import rateLimit from "@fastify/rate-limit"
import fp from "fastify-plugin"
import { config } from "./config.js"

/** fastify-plugin makes these settings apply to the whole app, not only to this plugin. */
export const security = fp(async (app) => {
  await app.register(helmet)
  await app.register(cors, { origin: config.allowedOrigins, credentials: true })
  await app.register(rateLimit, { max: 300, timeWindow: "15 minutes" })
})
//? auth

/** Slows down password guessing. */
export const loginLimit = { rateLimit: { max: 20, timeWindow: "15 minutes" } }
//?
