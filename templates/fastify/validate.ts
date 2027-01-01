import type { preValidationHookHandler } from "fastify"
import type { ZodType } from "zod"

/** Checks the request body and replaces it with the cleaned result. */
export const validateBody =
  (schema: ZodType): preValidationHookHandler =>
  (request, reply, done) => {
    const result = schema.safeParse(request.body)
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }))
      reply.code(400).send({ error: "Invalid input", details })
      return
    }
    request.body = result.data
    done()
  }
