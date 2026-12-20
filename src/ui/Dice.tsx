"use client";

import { motion } from "framer-motion";

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 28], [72, 28], [28, 50], [72, 50], [28, 72], [72, 72]],
};

export function Die({
  face,
  rolling,
  delay = 0,
}: {
  face: number;
  rolling: boolean;
  delay?: number;
}) {
  const pips = PIPS[face] ?? PIPS[1];
  return (
    <motion.div
      className={`die ${rolling ? "die-rolling" : ""}`}
      animate={
        rolling
          ? { rotateX: [0, 180, 360, 540, 720], rotateY: [0, 140, 280, 420, 560], y: [0, -18, 6, -10, 0] }
          : { rotateX: 0, rotateY: 0, y: 0 }
      }
      transition={{ duration: rolling ? 0.85 : 0.25, delay, ease: "easeInOut" }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {pips.map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r="9" fill="#1a140c" />
        ))}
      </svg>
    </motion.div>
  );
}

export function DicePair({
  dice,
  rolling,
}: {
  dice: [number, number] | null;
  rolling: boolean;
}) {
  const faces = dice ?? [1, 1];
  return (
    <div className="dice-pair" aria-live="polite" aria-label={dice ? `Rolled ${dice[0]} and ${dice[1]}` : "Dice ready"}>
      <Die face={rolling ? ((faces[0] + 2) % 6) + 1 : faces[0]} rolling={rolling} />
      <Die face={rolling ? ((faces[1] + 4) % 6) + 1 : faces[1]} rolling={rolling} delay={0.06} />
    </div>
  );
}
