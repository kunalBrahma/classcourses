import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { isInternalCaller } from "./rateLimiter";

// Off in tests (they call the API directly) and while no key is set (local
// development); tests/siteOnly.test.ts switches it on.
export const siteOnlySwitch = { enabled: env.NODE_ENV !== "test" };

// Only the student site's own server may call these routes: it sends
// X-Internal-Key, which never reaches a browser. For the routes that return the
// study content in bulk, so nobody can copy it as ready-made JSON. Never put it
// on a route the browser calls.
export const siteOnly = (req: Request, _res: Response, next: NextFunction) => {
  if (!siteOnlySwitch.enabled || !env.INTERNAL_API_KEY || isInternalCaller(req)) return next();
  next(new AppError(403, "This is only available on the Class Course website."));
};
