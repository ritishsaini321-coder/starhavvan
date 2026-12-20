import { NextResponse } from "next/server";
import { act, getRoom, isAction, publicRoom, seatFor } from "../../../../../server/rooms";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const room = await getRoom(code);
    if (!room) return NextResponse.json({ error: "No table with that code." }, { status: 404 });
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const seat = seatFor(room, token);
    if (!seat) return NextResponse.json({ error: "Join the table first." }, { status: 401 });
    const body = (await request.json()) as { action?: unknown };
    if (!isAction(body.action)) return NextResponse.json({ error: "Missing action." }, { status: 400 });
    await act(room, seat.id, body.action);
    return NextResponse.json(publicRoom(room, seat.id));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Action failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
