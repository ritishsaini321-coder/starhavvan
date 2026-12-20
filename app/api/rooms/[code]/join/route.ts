import { NextResponse } from "next/server";
import { joinRoom, publicRoom } from "../../../../../server/rooms";
import type { TokenId } from "../../../../../src/engine/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { name?: string; token?: TokenId };
    const joined = await joinRoom(code, body.name ?? "", body.token ?? "lantern");
    return NextResponse.json({ secret: joined.seat.secret, ...publicRoom(joined.room, joined.seat.id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not join.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
