import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { config } from "./config.js"

export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.databaseUrl }) })

export async function connectDatabase(): Promise<void> {
  // Connecting alone does not contact the server, so ask it something.
  await db.$queryRaw`SELECT 1`
}

export const disconnectDatabase = () => db.$disconnect()
