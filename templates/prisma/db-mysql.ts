import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import { PrismaClient } from "@prisma/client"
import { config } from "./config.js"

const url = new URL(config.databaseUrl)
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: decodeURIComponent(url.pathname.slice(1)),
  // Needed by MySQL 8 when the connection is not encrypted. Use TLS for a database on another machine.
  allowPublicKeyRetrieval: ["localhost", "127.0.0.1"].includes(url.hostname),
})

export const db = new PrismaClient({ adapter })

export async function connectDatabase(): Promise<void> {
  // Connecting alone does not contact the server, so ask it something.
  await db.$queryRaw`SELECT 1`
}

export const disconnectDatabase = () => db.$disconnect()
