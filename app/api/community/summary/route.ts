import { NextResponse } from "next/server";
import { getCommunitySummary } from "@/lib/community/queries";

export async function GET() {
  return NextResponse.json(await getCommunitySummary());
}
