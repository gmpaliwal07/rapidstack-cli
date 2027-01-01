import mongoose from "mongoose"

export interface User {
  id: string
  email: string
  name: string | null
  passwordHash: string
}

const UserModel = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      email: { type: String, required: true, unique: true },
      name: { type: String, default: null },
      passwordHash: { type: String, required: true },
    },
    { timestamps: true }
  )
)

type Document = InstanceType<typeof UserModel>
const toUser = (found: Document | null): User | undefined =>
  found ? { id: found.id, email: found.email, name: found.name ?? null, passwordHash: found.passwordHash } : undefined

export const findUserByEmail = async (email: string) => toUser(await UserModel.findOne({ email: { $eq: email } }))

export const findUserById = async (id: string) => (mongoose.isValidObjectId(id) ? toUser(await UserModel.findById(id)) : undefined)

/** Returns undefined if the email is already in use. */
export async function createUser(data: { email: string; name: string | null; passwordHash: string }): Promise<User | undefined> {
  // The unique index must exist first, or two requests at once could use the same email.
  await UserModel.init()
  try {
    return toUser(await UserModel.create(data))
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) return undefined
    throw error
  }
}
