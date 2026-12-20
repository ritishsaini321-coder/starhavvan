import type { Card } from "./types";

export const FORTUNE_CARDS: Card[] = [
  { id: 0, text: "Advance to GO. Collect $200.", effect: { type: "start" } },
  { id: 1, text: "Advance to Dubai. If you pass GO, collect $200.", effect: { type: "goto", space: 24 } },
  { id: 2, text: "Advance to Rome. If you pass GO, collect $200.", effect: { type: "goto", space: 11 } },
  { id: 3, text: "Advance to the nearest Utility. If owned, pay the owner ten times a fresh dice roll.", effect: { type: "nearestUtility" } },
  { id: 4, text: "Advance to the nearest Railroad. If owned, pay the owner twice the usual rent.", effect: { type: "nearestHub" } },
  { id: 5, text: "Bank pays you a dividend of $50.", effect: { type: "cash", amount: 50 } },
  { id: 6, text: "Get Out of Jail Free. Keep this card until you use it or trade it.", effect: { type: "release" } },
  { id: 7, text: "Go back 3 spaces.", effect: { type: "back", spaces: 3 } },
  { id: 8, text: "Go directly to Jail. Do not pass GO. Do not collect $200.", effect: { type: "jail" } },
  { id: 9, text: "Make general repairs on all your property: $25 per house, $100 per hotel.", effect: { type: "repairs", habitat: 25, dome: 100 } },
  { id: 10, text: "Speeding fine. Pay $15.", effect: { type: "cash", amount: -15 } },
  { id: 11, text: "Take a ride on the Orient Express. If you pass GO, collect $200.", effect: { type: "goto", space: 5 } },
  { id: 12, text: "Take a walk to Monaco.", effect: { type: "goto", space: 39 } },
  { id: 13, text: "You have been elected Chairman of the Board. Pay each player $50.", effect: { type: "payEach", amount: 50 } },
  { id: 14, text: "Your building loan matures. Collect $150.", effect: { type: "cash", amount: 150 } },
  { id: 15, text: "Advance to the nearest Railroad. If owned, pay the owner twice the usual rent.", effect: { type: "nearestHub" } },
];

export const TREASURY_CARDS: Card[] = [
  { id: 0, text: "Advance to GO. Collect $200.", effect: { type: "start" } },
  { id: 1, text: "Bank error in your favor. Collect $200.", effect: { type: "cash", amount: 200 } },
  { id: 2, text: "Doctor's fee. Pay $50.", effect: { type: "cash", amount: -50 } },
  { id: 3, text: "From sale of stock you get $50.", effect: { type: "cash", amount: 50 } },
  { id: 4, text: "Get Out of Jail Free. Keep this card until you use it or trade it.", effect: { type: "release" } },
  { id: 5, text: "Go directly to Jail. Do not pass GO. Do not collect $200.", effect: { type: "jail" } },
  { id: 6, text: "Holiday fund matures. Receive $100.", effect: { type: "cash", amount: 100 } },
  { id: 7, text: "Income tax refund. Collect $20.", effect: { type: "cash", amount: 20 } },
  { id: 8, text: "It is your birthday. Collect $10 from every player.", effect: { type: "eachPays", amount: 10 } },
  { id: 9, text: "Life insurance matures. Collect $100.", effect: { type: "cash", amount: 100 } },
  { id: 10, text: "Pay hospital fees of $100.", effect: { type: "cash", amount: -100 } },
  { id: 11, text: "Pay school fees of $50.", effect: { type: "cash", amount: -50 } },
  { id: 12, text: "Receive $25 consultancy fee.", effect: { type: "cash", amount: 25 } },
  { id: 13, text: "You are assessed for street repairs: $40 per house, $115 per hotel.", effect: { type: "repairs", habitat: 40, dome: 115 } },
  { id: 14, text: "You have won second prize in a beauty contest. Collect $10.", effect: { type: "cash", amount: 10 } },
  { id: 15, text: "You inherit $100.", effect: { type: "cash", amount: 100 } },
];

export function cardById(deck: "fortune" | "treasury", id: number): Card {
  const cards = deck === "fortune" ? FORTUNE_CARDS : TREASURY_CARDS;
  const card = cards[id];
  if (!card) throw new Error(`Missing ${deck} card ${id}`);
  return card;
}
