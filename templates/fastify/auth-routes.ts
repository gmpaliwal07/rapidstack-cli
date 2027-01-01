import type { FastifyPluginAsync } from "fastify"
import type { z } from "zod"
//? security
import { loginLimit } from "../security.js"
//?
import { validateBody } from "../validate.js"
import { requireUser } from "./guard.js"
import { login, loginSchema, refresh, refreshSchema, register, registerSchema } from "./service.js"

export const authRoutes: FastifyPluginAsync = async (app) => {
  const options = (schema: z.ZodType) => ({
    preValidation: validateBody(schema),
//? security
    config: loginLimit,
//?
  })

  app.post<{ Body: z.infer<typeof registerSchema> }>("/register", options(registerSchema), async (request, reply) => {
    const result = await register(request.body)
    return result ? reply.code(201).send(result) : reply.code(409).send({ error: "This email is already in use" })
  })

  app.post<{ Body: z.infer<typeof loginSchema> }>("/login", options(loginSchema), async (request, reply) => {
    return (await login(request.body)) ?? reply.code(401).send({ error: "Wrong email or password" })
  })

  app.post<{ Body: z.infer<typeof refreshSchema> }>("/refresh", options(refreshSchema), async (request, reply) => {
    return (await refresh(request.body.refreshToken)) ?? reply.code(401).send({ error: "Sign in again" })
  })

  app.get("/me", { preHandler: requireUser }, async (request) => ({ user: request.user }))
}
