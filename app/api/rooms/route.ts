import { NextResponse } from "next/server";
import { createRoom, publicRoom } from "../../../server/rooms";
import type { Settings, TokenId } from "../../../src/engine/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string; token?: TokenId; settings?: Partial<Settings> };
    const room = await createRoom(body.name ?? "", body.token ?? "comet", body.settings ?? {});
    return NextResponse.json({ secret: room.hostSecret, ...publicRoom(room, "p1") });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not open a table.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
