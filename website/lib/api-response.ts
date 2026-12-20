import { NextResponse } from "next/server";
import type { ApiResponse } from "@shared/types";

export function ok<T>(
  data: T,
  meta?: ApiResponse<T>["meta"],
  status = 200,
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
      ...(meta ? { meta } : {}),
    },
    { status },
  );
}

export function fail(error: string, status = 400): NextResponse<ApiResponse<null>> {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error,
    },
    { status },
  );
}
