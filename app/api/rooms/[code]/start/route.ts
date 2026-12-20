import { NextResponse } from "next/server";
import { getRoom, publicRoom, seatFor, startRoom } from "../../../../../server/rooms";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const room = await getRoom(code);
    if (!room) return NextResponse.json({ error: "No table with that code." }, { status: 404 });
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const seat = seatFor(room, token);
    if (!seat || seat.secret !== room.hostSecret) return NextResponse.json({ error: "Only the host can start." }, { status: 403 });
    await startRoom(room);
    return NextResponse.json(publicRoom(room, seat.id));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
