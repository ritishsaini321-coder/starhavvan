import { NextResponse } from "next/server";
import { addAi, getRoom, publicRoom, seatFor } from "../../../../../server/rooms";
import type { Difficulty } from "../../../../../src/engine/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const room = await getRoom(code);
    if (!room) return NextResponse.json({ error: "No table with that code." }, { status: 404 });
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const seat = seatFor(room, token);
    if (!seat || seat.secret !== room.hostSecret) return NextResponse.json({ error: "Only the host can add AI." }, { status: 403 });
    const body = (await request.json()) as { difficulty?: Difficulty };
    await addAi(room, body.difficulty ?? "normal");
    return NextResponse.json(publicRoom(room, seat.id));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not add AI.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
