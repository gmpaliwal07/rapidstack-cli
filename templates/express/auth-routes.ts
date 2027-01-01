import { Router } from "express"
//? security
import { loginLimit } from "../security.js"
//?
import { validateBody } from "../validate.js"
import { requireUser } from "./guard.js"
import { login, loginSchema, refresh, refreshSchema, register, registerSchema } from "./service.js"

export const authRoutes = Router()

//? security
authRoutes.use(["/register", "/login", "/refresh"], loginLimit)

//?
authRoutes.post("/register", validateBody(registerSchema), async (req, res) => {
  const result = await register(req.body)
  if (result) res.status(201).json(result)
  else res.status(409).json({ error: "This email is already in use" })
})

authRoutes.post("/login", validateBody(loginSchema), async (req, res) => {
  const result = await login(req.body)
  if (result) res.json(result)
  else res.status(401).json({ error: "Wrong email or password" })
})

authRoutes.post("/refresh", validateBody(refreshSchema), async (req, res) => {
  const tokens = await refresh(req.body.refreshToken)
  if (tokens) res.json(tokens)
  else res.status(401).json({ error: "Sign in again" })
})

authRoutes.get("/me", requireUser, (req, res) => {
  res.json({ user: req.user })
})
