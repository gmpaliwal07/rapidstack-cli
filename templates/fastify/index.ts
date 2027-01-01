import { app } from "./app.js"
import { config } from "./config.js"
import { logger } from "./logger.js"
//? database
import { connectDatabase, disconnectDatabase } from "./db.js"

await connectDatabase()
logger.info("Connected to the database")
//?

await app.listen({ port: config.port, host: "0.0.0.0" })
logger.info(`Listening on http://localhost:${config.port}`)

async function shutdown(): Promise<void> {
  logger.info("Shutting down")
  // Do not wait forever for open connections.
  setTimeout(() => process.exit(1), 10_000).unref()
  await app.close()
//? database
  await disconnectDatabase()
//?
  process.exit(0)
}
process.once("SIGTERM", shutdown)
process.once("SIGINT", shutdown)
