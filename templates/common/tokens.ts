import jwt from "jsonwebtoken"
import { config } from "../config.js"

type TokenType = "access" | "refresh"

const create = (userId: string, type: TokenType, expiresIn: number) =>
  jwt.sign({ type }, config.jwtSecret, { algorithm: "HS256", subject: userId, expiresIn })

export const createTokens = (userId: string) => ({
  accessToken: create(userId, "access", config.accessTokenSeconds),
  refreshToken: create(userId, "refresh", config.refreshTokenSeconds),
})

/** Returns the user id, or undefined if the token is invalid, expired or of the other type. */
export function readToken(token: string, type: TokenType): string | undefined {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] })
    // Without this check, a refresh token would also work as a long-lived access token.
    return typeof payload === "object" && payload.type === type ? payload.sub : undefined
  } catch {
    return undefined
  }
}
