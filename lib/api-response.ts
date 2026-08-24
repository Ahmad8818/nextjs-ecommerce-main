import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Consistent API response + error architecture.
 * Every route should use these so status codes and error shapes are uniform.
 * Error shape: { error: string, details?: unknown }
 */

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function created<T>(data: T) {
  return NextResponse.json(data, { status: 201 });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function badRequest(error = "Bad request", details?: unknown) {
  return NextResponse.json({ error, details }, { status: 400 });
}

export function unauthorized(error = "Unauthorized") {
  return NextResponse.json({ error }, { status: 401 });
}

export function forbidden(error = "Forbidden") {
  return NextResponse.json({ error }, { status: 403 });
}

export function notFound(error = "Not found") {
  return NextResponse.json({ error }, { status: 404 });
}

export function conflict(error = "Conflict") {
  return NextResponse.json({ error }, { status: 409 });
}

export function tooManyRequests(error = "Too many requests. Please try again later.") {
  return NextResponse.json({ error }, { status: 429 });
}

export function serverError(error = "Something went wrong") {
  return NextResponse.json({ error }, { status: 500 });
}

/** Convert a ZodError into a 400 response with field-level details. */
export function fromZod(error: ZodError) {
  return NextResponse.json(
    { error: "Validation failed", details: error.flatten() },
    { status: 400 }
  );
}
