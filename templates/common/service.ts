import bcrypt from "bcryptjs"
import { z } from "zod"
import { createUser, findUserByEmail, findUserById, type User } from "../users.js"
import { createTokens, readToken } from "./tokens.js"

const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
// bcrypt ignores everything after 72 bytes.
const password = z.string().min(8).refine((value) => Buffer.byteLength(value) <= 72, "Too long: at most 72 bytes")

export const registerSchema = z.object({ email, password, name: z.string().trim().min(1).max(100).optional() })
export const loginSchema = z.object({ email, password: z.string().min(1).max(200) })
export const refreshSchema = z.object({ refreshToken: z.string().max(4096) })

const ROUNDS = 12
/** Compared against when the email is unknown, so that the response time does not reveal it. */
const unknownUserHash = bcrypt.hash("no user has this password", ROUNDS)

const publicUser = ({ id, email, name }: User) => ({ id, email, name })
const session = (user: User) => ({ user: publicUser(user), ...createTokens(user.id) })

/** Returns undefined if the email is already in use. */
export async function register(input: z.infer<typeof registerSchema>) {
  const passwordHash = await bcrypt.hash(input.password, ROUNDS)
  const user = await createUser({ email: input.email, name: input.name ?? null, passwordHash })
  return user && session(user)
}

/** Returns undefined if the email or the password is wrong. */
export async function login(input: z.infer<typeof loginSchema>) {
  const user = await findUserByEmail(input.email)
  const correct = await bcrypt.compare(input.password, user?.passwordHash ?? (await unknownUserHash))
  return user && correct ? session(user) : undefined
}

export async function refresh(refreshToken: string) {
  const id = readToken(refreshToken, "refresh")
  const user = id ? await findUserById(id) : undefined
  return user ? createTokens(user.id) : undefined
}

/** Finds the user for an "Authorization: Bearer ..." header. */
export async function authenticate(header: string | undefined) {
  const token = /^Bearer (\S+)$/i.exec(header ?? "")?.[1]
  const id = token ? readToken(token, "access") : undefined
  const user = id ? await findUserById(id) : undefined
  return user ? publicUser(user) : undefined
}

export type PublicUser = ReturnType<typeof publicUser>
