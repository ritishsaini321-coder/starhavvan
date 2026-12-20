import type { ColorGroup, Space } from "./types";

export const START_SALARY = 200;
export const JAIL_FINE = 50;
export const JAIL_INDEX = 10;
export const HABITAT_LIMIT = 32;
export const DOME_LIMIT = 12;
export const HUBS = [5, 15, 25, 35];
export const UTILITIES = [12, 28];
export const HUB_RENT = [25, 50, 100, 200];

export const GROUP_SPACES: Record<ColorGroup, number[]> = {
  brown: [1, 3],
  lightblue: [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  darkblue: [37, 39],
};

export const GROUP_COLOR: Record<ColorGroup, string> = {
  brown: "#8b5a2b",
  lightblue: "#7ec8e3",
  pink: "#d946a6",
  orange: "#f08a24",
  red: "#e23b3b",
  yellow: "#f0d000",
  green: "#1f9d55",
  darkblue: "#1d4ed8",
};

export const SPACES: Space[] = [
  { index: 0, name: "GO", short: "GO", kind: "start" },
  { index: 1, name: "Cairo", short: "Cairo", kind: "property", group: "brown", price: 60, rent: [2, 10, 30, 90, 160, 250], houseCost: 50, mortgage: 30 },
  { index: 2, name: "Community Chest", short: "Chest", kind: "treasury" },
  { index: 3, name: "Bangkok", short: "Bang.", kind: "property", group: "brown", price: 60, rent: [4, 20, 60, 180, 320, 450], houseCost: 50, mortgage: 30 },
  { index: 4, name: "Income Tax", short: "Tax", kind: "tax", tax: 200 },
  { index: 5, name: "Orient Express", short: "Rail", kind: "hub", price: 200, mortgage: 100 },
  { index: 6, name: "Athens", short: "Ath.", kind: "property", group: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgage: 50 },
  { index: 7, name: "Chance", short: "?", kind: "fortune" },
  { index: 8, name: "Lisbon", short: "Lisb.", kind: "property", group: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgage: 50 },
  { index: 9, name: "Prague", short: "Prag.", kind: "property", group: "lightblue", price: 120, rent: [8, 40, 100, 300, 450, 600], houseCost: 50, mortgage: 60 },
  { index: 10, name: "Jail / Just Visiting", short: "Jail", kind: "jail" },
  { index: 11, name: "Rome", short: "Rome", kind: "property", group: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgage: 70 },
  { index: 12, name: "Power Grid", short: "Power", kind: "utility", price: 150, mortgage: 75 },
  { index: 13, name: "Madrid", short: "Madrid", kind: "property", group: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgage: 70 },
  { index: 14, name: "Amsterdam", short: "Amster.", kind: "property", group: "pink", price: 160, rent: [12, 60, 180, 500, 700, 900], houseCost: 100, mortgage: 80 },
  { index: 15, name: "Trans-Siberian", short: "Siber.", kind: "hub", price: 200, mortgage: 100 },
  { index: 16, name: "Toronto", short: "Toronto", kind: "property", group: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgage: 90 },
  { index: 17, name: "Community Chest", short: "Chest", kind: "treasury" },
  { index: 18, name: "Sydney", short: "Sydney", kind: "property", group: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgage: 90 },
  { index: 19, name: "Seoul", short: "Seoul", kind: "property", group: "orange", price: 200, rent: [16, 80, 220, 600, 800, 1000], houseCost: 100, mortgage: 100 },
  { index: 20, name: "Free Parking", short: "Parking", kind: "parking" },
  { index: 21, name: "Berlin", short: "Berl.", kind: "property", group: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgage: 110 },
  { index: 22, name: "Chance", short: "?", kind: "fortune" },
  { index: 23, name: "Chicago", short: "Chi.", kind: "property", group: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgage: 110 },
  { index: 24, name: "Dubai", short: "Dubai", kind: "property", group: "red", price: 240, rent: [20, 100, 300, 750, 925, 1100], houseCost: 150, mortgage: 120 },
  { index: 25, name: "Eurostar", short: "Euro", kind: "hub", price: 200, mortgage: 100 },
  { index: 26, name: "Singapore", short: "Sing.", kind: "property", group: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgage: 130 },
  { index: 27, name: "Hong Kong", short: "HK", kind: "property", group: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgage: 130 },
  { index: 28, name: "Water Works", short: "H2O", kind: "utility", price: 150, mortgage: 75 },
  { index: 29, name: "San Francisco", short: "S.F.", kind: "property", group: "yellow", price: 280, rent: [24, 120, 360, 850, 1025, 1200], houseCost: 150, mortgage: 140 },
  { index: 30, name: "Go To Jail", short: "To Jail", kind: "gotojail" },
  { index: 31, name: "Paris", short: "Paris", kind: "property", group: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgage: 150 },
  { index: 32, name: "London", short: "London", kind: "property", group: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgage: 150 },
  { index: 33, name: "Community Chest", short: "Chest", kind: "treasury" },
  { index: 34, name: "Tokyo", short: "Tokyo", kind: "property", group: "green", price: 320, rent: [28, 150, 450, 1000, 1200, 1400], houseCost: 200, mortgage: 160 },
  { index: 35, name: "Shinkansen", short: "Bullet", kind: "hub", price: 200, mortgage: 100 },
  { index: 36, name: "Chance", short: "?", kind: "fortune" },
  { index: 37, name: "New York", short: "NYC", kind: "property", group: "darkblue", price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, mortgage: 175 },
  { index: 38, name: "Luxury Tax", short: "Luxury", kind: "tax", tax: 100 },
  { index: 39, name: "Monaco", short: "Monaco", kind: "property", group: "darkblue", price: 400, rent: [50, 200, 600, 1400, 1700, 2000], houseCost: 200, mortgage: 200 },
];

export function isOwnable(index: number): boolean {
  const kind = SPACES[index]?.kind;
  return kind === "property" || kind === "hub" || kind === "utility";
}

export function money(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}$${Math.abs(amount).toLocaleString("en-US")}`;
}

/** @deprecated Use money(); kept so older call sites still format dollars. */
export function credits(amount: number): string {
  return money(amount);
}
