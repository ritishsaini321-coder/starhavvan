import { NextResponse } from "next/server";
import { advanceAi, getRoom, publicRoom, seatFor } from "../../../../server/rooms";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const room = await getRoom(code);
  if (!room) return NextResponse.json({ error: "No table with that code." }, { status: 404 });
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const seat = seatFor(room, token);
  if (!seat) return NextResponse.json({ error: "Join the table first." }, { status: 401 });
  await advanceAi(room);
  return NextResponse.json(publicRoom(room, seat.id));
}
