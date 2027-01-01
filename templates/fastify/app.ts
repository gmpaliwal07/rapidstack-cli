import Fastify, { type FastifyError } from "fastify"
import { logger } from "./logger.js"
//? security
import { config } from "./config.js"
import { security } from "./security.js"
//?
//? auth
import { authRoutes } from "./auth/routes.js"
//?

//? security
export const app = Fastify({ trustProxy: (_address, hop) => hop < config.trustedProxies })
//?
//? !security
export const app = Fastify()
//?

app.setNotFoundHandler((_request, reply) => {
  reply.code(404).send({ error: "Not found" })
})

app.setErrorHandler<FastifyError>((error, request, reply) => {
  const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500
  if (status === 500) logger.error({ err: error, method: request.method, path: request.routeOptions.url }, "Request failed")
  // Details of unexpected errors stay in the log.
  reply.code(status).send({ error: status === 500 ? "Internal server error" : error.message })
})
//? security

await app.register(security)
//?

app.get("/health", async () => ({ status: "ok" }))
//? auth
await app.register(authRoutes, { prefix: "/auth" })
//?
