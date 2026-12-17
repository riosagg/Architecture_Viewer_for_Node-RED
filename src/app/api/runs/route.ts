import { NextResponse } from "next/server";

import { loadNodeRedRuns } from "@/lib/node-red-export-loader";
import { resolveProjectPackId } from "@/project-packs/registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const payload = await loadNodeRedRuns(resolveProjectPackId(process.env.NEXT_PUBLIC_PROJECT_PACK_ID));

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
