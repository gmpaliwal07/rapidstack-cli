import type { User } from "@prisma/client"
import { db } from "./db.js"

export type { User }

export const findUserByEmail = (email: string) => db.user.findUnique({ where: { email } })
export const findUserById = (id: string) => db.user.findUnique({ where: { id } })

/** Returns undefined if the email is already in use. */
export async function createUser(data: { email: string; name: string | null; passwordHash: string }): Promise<User | undefined> {
  try {
    return await db.user.create({ data })
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") return undefined
    throw error
  }
}
