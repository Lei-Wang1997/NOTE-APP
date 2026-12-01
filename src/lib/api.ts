import { NextResponse } from "next/server";
import { Unauthorized, requireSession } from "./auth";

/** Wrap a route handler: require login, map errors to JSON. */
export function guarded<T extends unknown[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    try {
      await requireSession();
      return await fn(...args);
    } catch (e) {
      if (e instanceof Unauthorized) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      }
      const msg = (e as Error).message || "error";
      const status = /not found|ENOENT/i.test(msg)
        ? 404
        : /invalid|exists|root|large/i.test(msg)
          ? 400
          : 500;
      return NextResponse.json({ error: msg }, { status });
    }
  };
}
