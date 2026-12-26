import { AppError } from "./AppError";

// What Sentry should hear about: only errors that globalErrorHandler
// (middleware/error.middleware.ts) answers with a 5xx; keep the two in step.
// Sentry's own check reads err.status, which Zod and Prisma errors don't have, so
// a mistyped email was reported as a crash. Compared by name: src/instrument.ts
// uses this before anything else is loaded, so it must not import Prisma.
export const isUnexpectedError = (err: unknown): boolean => {
  if (err instanceof AppError) return err.statusCode >= 500;
  const e = (err ?? {}) as { name?: string; code?: string; status?: unknown; statusCode?: unknown };
  if (e.name === "ZodError") return false;
  if (e.name === "PrismaClientKnownRequestError" && (e.code === "P2002" || e.code === "P2025")) return false;
  const status = Number(e.status ?? e.statusCode);
  return !(status >= 400 && status < 500);
};
