import type { RequestHandler } from "express"
import type { ZodType } from "zod"

/** Checks the request body and replaces it with the cleaned result. */
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }))
      res.status(400).json({ error: "Invalid input", details })
      return
    }
    req.body = result.data
    next()
  }
