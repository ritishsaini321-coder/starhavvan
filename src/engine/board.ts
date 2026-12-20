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
  dust: [1, 3],
  frost: [6, 8, 9],
  bloom: [11, 13, 14],
  ember: [16, 18, 19],
  flare: [21, 23, 24],
  tide: [26, 27, 29],
  grove: [31, 32, 34],
  void: [37, 39],
};

export const GROUP_COLOR: Record<ColorGroup, string> = {
  dust: "#c9844a",
  frost: "#7ec8e3",
  bloom: "#e38ad4",
  ember: "#f0a15a",
  flare: "#ef6b6b",
  tide: "#f0d36a",
  grove: "#6dcaa0",
  void: "#8ea2ff",
};

export const SPACES: Space[] = [
  { index: 0, name: "Start Gate", short: "Start", kind: "start" },
  { index: 1, name: "Dustwell Claim", short: "Dust", kind: "property", group: "dust", price: 60, rent: [2, 10, 30, 90, 160, 250], houseCost: 50, mortgage: 30 },
  { index: 2, name: "Treasury", short: "Treas", kind: "treasury" },
  { index: 3, name: "Ashpan Flats", short: "Ash", kind: "property", group: "dust", price: 60, rent: [4, 20, 60, 180, 320, 450], houseCost: 50, mortgage: 30 },
  { index: 4, name: "Colony Levy", short: "Levy", kind: "tax", tax: 200 },
  { index: 5, name: "Northline Dock", short: "North", kind: "hub", price: 200, mortgage: 100 },
  { index: 6, name: "Frostlane", short: "Frost", kind: "property", group: "frost", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgage: 50 },
  { index: 7, name: "Fortune", short: "Luck", kind: "fortune" },
  { index: 8, name: "Glassmere", short: "Glass", kind: "property", group: "frost", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, mortgage: 50 },
  { index: 9, name: "Pale Orbit", short: "Orbit", kind: "property", group: "frost", price: 120, rent: [8, 40, 100, 300, 450, 600], houseCost: 50, mortgage: 60 },
  { index: 10, name: "Holding Ring", short: "Hold", kind: "jail" },
  { index: 11, name: "Bloom Court", short: "Bloom", kind: "property", group: "bloom", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgage: 70 },
  { index: 12, name: "Solar Array", short: "Solar", kind: "utility", price: 150, mortgage: 75 },
  { index: 13, name: "Petal Span", short: "Petal", kind: "property", group: "bloom", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, mortgage: 70 },
  { index: 14, name: "Canopy Walk", short: "Canopy", kind: "property", group: "bloom", price: 160, rent: [12, 60, 180, 500, 700, 900], houseCost: 100, mortgage: 80 },
  { index: 15, name: "Eastline Dock", short: "East", kind: "hub", price: 200, mortgage: 100 },
  { index: 16, name: "Ember Quay", short: "Ember", kind: "property", group: "ember", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgage: 90 },
  { index: 17, name: "Treasury", short: "Treas", kind: "treasury" },
  { index: 18, name: "Kiln Street", short: "Kiln", kind: "property", group: "ember", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, mortgage: 90 },
  { index: 19, name: "Forge Avenue", short: "Forge", kind: "property", group: "ember", price: 200, rent: [16, 80, 220, 600, 800, 1000], houseCost: 100, mortgage: 100 },
  { index: 20, name: "Commons Park", short: "Park", kind: "parking" },
  { index: 21, name: "Flare Market", short: "Flare", kind: "property", group: "flare", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgage: 110 },
  { index: 22, name: "Fortune", short: "Luck", kind: "fortune" },
  { index: 23, name: "Signal Row", short: "Signal", kind: "property", group: "flare", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, mortgage: 110 },
  { index: 24, name: "Crown Circuit", short: "Circuit", kind: "property", group: "flare", price: 240, rent: [20, 100, 300, 750, 925, 1100], houseCost: 150, mortgage: 120 },
  { index: 25, name: "Southline Dock", short: "South", kind: "hub", price: 200, mortgage: 100 },
  { index: 26, name: "Tide Gallery", short: "Tide", kind: "property", group: "tide", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgage: 130 },
  { index: 27, name: "Harborlight", short: "Harbor", kind: "property", group: "tide", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, mortgage: 130 },
  { index: 28, name: "Ice Works", short: "Ice", kind: "utility", price: 150, mortgage: 75 },
  { index: 29, name: "Moonwell", short: "Moon", kind: "property", group: "tide", price: 280, rent: [24, 120, 360, 850, 1025, 1200], houseCost: 150, mortgage: 140 },
  { index: 30, name: "Go To Holding", short: "To Hold", kind: "gotojail" },
  { index: 31, name: "Grove Terrace", short: "Grove", kind: "property", group: "grove", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgage: 150 },
  { index: 32, name: "Orchard Ring", short: "Orchard", kind: "property", group: "grove", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, mortgage: 150 },
  { index: 33, name: "Treasury", short: "Treas", kind: "treasury" },
  { index: 34, name: "High Canopy", short: "High", kind: "property", group: "grove", price: 320, rent: [28, 150, 450, 1000, 1200, 1400], houseCost: 200, mortgage: 160 },
  { index: 35, name: "Westline Dock", short: "West", kind: "hub", price: 200, mortgage: 100 },
  { index: 36, name: "Fortune", short: "Luck", kind: "fortune" },
  { index: 37, name: "Void Spire", short: "Spire", kind: "property", group: "void", price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, mortgage: 175 },
  { index: 38, name: "Luxury Tithe", short: "Tithe", kind: "tax", tax: 100 },
  { index: 39, name: "Starhaven Crown", short: "Crown", kind: "property", group: "void", price: 400, rent: [50, 200, 600, 1400, 1700, 2000], houseCost: 200, mortgage: 200 },
];

export function isOwnable(index: number): boolean {
  const kind = SPACES[index]?.kind;
  return kind === "property" || kind === "hub" || kind === "utility";
}

export function credits(amount: number): string {
  return `${amount.toLocaleString("en-US")} credits`;
}
