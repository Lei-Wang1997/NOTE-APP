import { NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { tree } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const GET = guarded(async () => {
  return NextResponse.json(await tree());
});
