import mongoose from "mongoose"
import { config } from "./config.js"

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(config.databaseUrl, { serverSelectionTimeoutMS: 5000 })
}

export const disconnectDatabase = () => mongoose.disconnect()
