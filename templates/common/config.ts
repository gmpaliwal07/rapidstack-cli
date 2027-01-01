import "dotenv/config"

function number(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback)
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a whole number`)
  return value
}
//? auth | database

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is missing. See .env.example`)
  return value
}
//?

export const config = {
  production: process.env.NODE_ENV === "production",
  port: number("PORT", 3000),
  logLevel: process.env.LOG_LEVEL || "info",
//? database
  databaseUrl: required("DATABASE_URL"),
//?
//? auth
  jwtSecret: required("JWT_SECRET"),
  accessTokenSeconds: number("ACCESS_TOKEN_MINUTES", 15) * 60,
  refreshTokenSeconds: number("REFRESH_TOKEN_DAYS", 7) * 24 * 60 * 60,
//?
//? security
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  trustedProxies: number("TRUSTED_PROXIES", 0),
//?
}
//? auth

if (config.jwtSecret.length < 32) throw new Error("JWT_SECRET must have at least 32 characters")
//?
