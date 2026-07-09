import { NextResponse } from "next/server";

export function apiError(
  status: number,
  code: string,
  message: string,
  action?: string,
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        action,
        requestId: crypto.randomUUID(),
      },
    },
    { status },
  );
}

export const unauthorized = () =>
  apiError(401, "UNAUTHENTICATED", "ログインが必要です", "ログインしてください");

export const notFound = () =>
  apiError(404, "PROJECT_NOT_FOUND", "指定されたprojectが見つかりません");

// A non-fatal, informational counterpart to apiError: embedded inside a
// successful response body (e.g. alongside a created reference) rather
// than replacing it, for cases like "the reference was saved, but we
// couldn't get enough public information from the URL" (AT-03).
export function guidance(code: string, message: string, action: string) {
  return { code, message, action, requestId: crypto.randomUUID() };
}
