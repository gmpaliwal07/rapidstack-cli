import type { preHandlerAsyncHookHandler } from "fastify"
import { authenticate, type PublicUser } from "./service.js"

declare module "fastify" {
  interface FastifyRequest {
    user?: PublicUser
  }
}

/** Use on routes that need a signed-in user. Sets request.user. */
export const requireUser: preHandlerAsyncHookHandler = async (request, reply) => {
  request.user = await authenticate(request.headers.authorization)
  if (!request.user) return reply.code(401).send({ error: "Sign in first" })
}
