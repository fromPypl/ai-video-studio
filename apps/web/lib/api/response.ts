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
