import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { search } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const GET = guarded(async (req: NextRequest) => {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ hits: [] });
  return NextResponse.json({ hits: await search(q) });
});
