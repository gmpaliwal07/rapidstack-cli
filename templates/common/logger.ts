//? logger
import { pino } from "pino"
import { config } from "./config.js"

export const logger = pino({
  level: config.logLevel,
  redact: ["password", "*.password", "*.accessToken", "*.refreshToken", "req.headers.authorization"],
  ...(!config.production && { transport: { target: "pino-pretty" } }),
})
//?
//? !logger
/** A small logger. Replace it with a library such as pino when you need more. */
const write = (method: "log" | "error") => (details: unknown, message?: string) =>
  message === undefined ? console[method](details) : console[method](message, details)

export const logger = { info: write("log"), error: write("error") }
//?
