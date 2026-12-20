import { createServer } from "node:http";
import { act, addAi, createRoom, getRoom, joinRoom, publicRoom, seatFor, startRoom } from "./rooms";
import type { Action, Difficulty, Settings, TokenId } from "../src/engine/types";

const port = 43125;

function readBody(req: import("node:http").IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      if (chunks.length === 0) resolve({});
      else {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (error) {
          reject(error);
        }
      }
    });
  });
}

function send(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    });
    res.end();
    return;
  }
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const auth = req.headers.authorization?.replace(/^Bearer /, "");
    if (req.method === "POST" && url.pathname === "/api/rooms") {
      const body = (await readBody(req)) as { name?: string; token?: TokenId; settings?: Partial<Settings> };
      const room = createRoom(body.name ?? "", body.token ?? "comet", body.settings ?? {});
      send(res, 200, { secret: room.hostSecret, ...publicRoom(room, "p1") });
      return;
    }
    const match = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)(?:\/(join|start|ai|action))?$/i);
    if (!match) {
      send(res, 404, { error: "Not found." });
      return;
    }
    const room = getRoom(match[1]);
    if (!room) {
      send(res, 404, { error: "No table with that code." });
      return;
    }
    const seat = seatFor(room, auth);
    if (req.method === "GET" && !match[2]) {
      send(res, 200, publicRoom(room, seat?.id ?? null));
      return;
    }
    if (req.method === "POST" && match[2] === "join") {
      const body = (await readBody(req)) as { name?: string; token?: TokenId };
      const joined = joinRoom(room.code, body.name ?? "", body.token ?? "lantern");
      send(res, 200, { secret: joined.seat.secret, ...publicRoom(joined.room, joined.seat.id) });
      return;
    }
    if (!seat) {
      send(res, 401, { error: "Join the table first." });
      return;
    }
    if (req.method === "POST" && match[2] === "ai") {
      if (seat.secret !== room.hostSecret) throw new Error("Only the host can add AI.");
      const body = (await readBody(req)) as { difficulty?: Difficulty };
      addAi(room, body.difficulty ?? "normal");
      send(res, 200, publicRoom(room, seat.id));
      return;
    }
    if (req.method === "POST" && match[2] === "start") {
      if (seat.secret !== room.hostSecret) throw new Error("Only the host can start.");
      await startRoom(room);
      send(res, 200, publicRoom(room, seat.id));
      return;
    }
    if (req.method === "POST" && match[2] === "action") {
      const body = (await readBody(req)) as { action?: Action };
      if (!body.action) throw new Error("Missing action.");
      await act(room, seat.id, body.action);
      send(res, 200, publicRoom(room, seat.id));
      return;
    }
    send(res, 404, { error: "Not found." });
  } catch (error) {
    send(res, 400, { error: error instanceof Error ? error.message : "Request failed." });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Starhaven rooms on ${port}`);
});
