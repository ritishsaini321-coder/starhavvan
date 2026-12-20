import type { Card } from "./types";

export const FORTUNE_CARDS: Card[] = [
  { id: 0, text: "Advance to Start Gate. Collect 200 credits.", effect: { type: "start" } },
  { id: 1, text: "Advance to Crown Circuit. If you pass Start Gate, collect 200 credits.", effect: { type: "goto", space: 24 } },
  { id: 2, text: "Advance to Bloom Court. If you pass Start Gate, collect 200 credits.", effect: { type: "goto", space: 11 } },
  { id: 3, text: "Advance to the nearest utility. If it is owned, pay the owner ten times a fresh dice roll.", effect: { type: "nearestUtility" } },
  { id: 4, text: "Advance to the nearest dock. If it is owned, pay the owner double the usual fee.", effect: { type: "nearestHub" } },
  { id: 5, text: "The colony pays you a survey grant of 50 credits.", effect: { type: "cash", amount: 50 } },
  { id: 6, text: "Holding release. Keep this pass until you use it or trade it.", effect: { type: "release" } },
  { id: 7, text: "A debris alert sends you back 3 spaces.", effect: { type: "back", spaces: 3 } },
  { id: 8, text: "Go directly to the Holding Ring. Do not pass Start Gate.", effect: { type: "jail" } },
  { id: 9, text: "Hull repairs: pay 25 credits per habitat and 100 credits per dome.", effect: { type: "repairs", habitat: 25, dome: 100 } },
  { id: 10, text: "Lane violation. Pay 15 credits.", effect: { type: "cash", amount: -15 } },
  { id: 11, text: "Ride to Northline Dock. If you pass Start Gate, collect 200 credits.", effect: { type: "goto", space: 5 } },
  { id: 12, text: "Take the long walk to Starhaven Crown.", effect: { type: "goto", space: 39 } },
  { id: 13, text: "You are named ring speaker. Pay each other colonist 50 credits.", effect: { type: "payEach", amount: 50 } },
  { id: 14, text: "Your works loan matures. Collect 150 credits.", effect: { type: "cash", amount: 150 } },
  { id: 15, text: "Advance to the nearest dock. If it is owned, pay the owner double the usual fee.", effect: { type: "nearestHub" } },
];

export const TREASURY_CARDS: Card[] = [
  { id: 0, text: "Advance to Start Gate. Collect 200 credits.", effect: { type: "start" } },
  { id: 1, text: "A ledger error is corrected in your favor. Collect 200 credits.", effect: { type: "cash", amount: 200 } },
  { id: 2, text: "Clinic fee. Pay 50 credits.", effect: { type: "cash", amount: -50 } },
  { id: 3, text: "Your colony shares pay a dividend of 50 credits.", effect: { type: "cash", amount: 50 } },
  { id: 4, text: "Holding release. Keep this pass until you use it or trade it.", effect: { type: "release" } },
  { id: 5, text: "Go directly to the Holding Ring. Do not pass Start Gate.", effect: { type: "jail" } },
  { id: 6, text: "The festival fund matures. Collect 100 credits.", effect: { type: "cash", amount: 100 } },
  { id: 7, text: "Levy refund. Collect 20 credits.", effect: { type: "cash", amount: 20 } },
  { id: 8, text: "It is founding day. Collect 10 credits from every other colonist.", effect: { type: "eachPays", amount: 10 } },
  { id: 9, text: "Hull insurance pays out. Collect 100 credits.", effect: { type: "cash", amount: 100 } },
  { id: 10, text: "Pay a hospital fee of 100 credits.", effect: { type: "cash", amount: -100 } },
  { id: 11, text: "Pay an academy fee of 50 credits.", effect: { type: "cash", amount: -50 } },
  { id: 12, text: "Receive a consulting fee of 25 credits.", effect: { type: "cash", amount: 25 } },
  { id: 13, text: "Ring repairs: pay 40 credits per habitat and 115 credits per dome.", effect: { type: "repairs", habitat: 40, dome: 115 } },
  { id: 14, text: "Your habitat wins a design prize. Collect 10 credits.", effect: { type: "cash", amount: 10 } },
  { id: 15, text: "You inherit 100 credits.", effect: { type: "cash", amount: 100 } },
];

export function cardById(deck: "fortune" | "treasury", id: number): Card {
  const cards = deck === "fortune" ? FORTUNE_CARDS : TREASURY_CARDS;
  const card = cards[id];
  if (!card) throw new Error(`Missing ${deck} card ${id}`);
  return card;
}
