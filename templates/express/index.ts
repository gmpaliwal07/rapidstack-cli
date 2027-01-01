import { app } from "./app.js"
import { config } from "./config.js"
import { logger } from "./logger.js"
//? database
import { connectDatabase, disconnectDatabase } from "./db.js"

await connectDatabase()
logger.info("Connected to the database")
//?

const server = app.listen(config.port, (error) => {
  if (error) throw error
  logger.info(`Listening on http://localhost:${config.port}`)
})

function shutdown(): void {
  logger.info("Shutting down")
  server.close(async () => {
//? database
    await disconnectDatabase()
//?
    process.exit(0)
  })
  // Do not wait forever for open connections.
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.once("SIGTERM", shutdown)
process.once("SIGINT", shutdown)
