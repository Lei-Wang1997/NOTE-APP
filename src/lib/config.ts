import path from "node:path";

export const config = {
  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || "./data"),
  authSecret: process.env.AUTH_SECRET || "dev-secret-please-change-me-0123456789",
  password: process.env.APP_PASSWORD || "",
  passwordHash: process.env.APP_PASSWORD_HASH || "",
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    enabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  },
  allowedEmails: (process.env.ALLOWED_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  gitAutocommit: process.env.GIT_AUTOCOMMIT === "true",
  sessionDays: Number(process.env.SESSION_DAYS || 30),
  maxUploadBytes: 20 * 1024 * 1024,
};
