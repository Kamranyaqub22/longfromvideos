import type { Word } from "../schema";

/**
 * Finds when the narrator first mentions each on-screen item, so the item can appear
 * as it is spoken instead of on a fixed schedule.
 *
 * Ordered (lists, timelines): item i is searched for only after item i-1's match, so a
 * list builds up in the order the narration covers it. Unordered (chart bars, map
 * countries): each item is matched independently, so it can appear in any order. Returns the start time (seconds,
 * relative to the scene) of the first matching word, or null when nothing matches
 * (the caller then falls back to an even stagger).
 */
export function cueTimes(items: string[], words: Word[], ordered = true): (number | null)[] {
  const spoken = words.map((w) => norm(w.text));
  let from = 0;
  return items.map((item) => {
    const keys = keywords(item);
    if (!keys.length) return null;
    for (let i = from; i < spoken.length; i++) {
      if (keys.some((k) => matches(spoken[i], k))) {
        if (ordered) from = i + 1;
        return words[i].start;
      }
    }
    return null;
  });
}

const STOP = new Set(
  "the a an and or of to in on at by for from with is are was were be been it its this that these those than then as into over after before about what why how who will can could would should does did do has have had not no yes our your their there here more most less very just also only still".split(" "),
);

/** Spoken forms for figures that appear on screen as digits. */
const DIGIT_WORDS: Record<string, string> = {
  "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten",
};
const MONTHS: Record<string, string> = {
  jan: "january", feb: "february", mar: "march", apr: "april", jun: "june", jul: "july", aug: "august", sep: "september", sept: "september", oct: "october", nov: "november", dec: "december",
};

export function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

export function keywords(item: string): string[] {
  const out: string[] = [];
  for (const raw of item.split(/[\s/–—-]+/)) {
    const w = norm(raw);
    if (!w) continue;
    if (MONTHS[w]) out.push(MONTHS[w]);
    else if (DIGIT_WORDS[w]) out.push(DIGIT_WORDS[w]);
    else if (/^[a-z]+$/.test(w) && w.length >= 3 && !STOP.has(w)) out.push(w);
  }
  return out;
}

/** Same word, allowing simple plurals/possessives ("price" ~ "prices", "japans" ~ "japan"). */
function matches(spoken: string, key: string): boolean {
  if (!spoken) return false;
  if (spoken === key) return true;
  const stem = (s: string) => s.replace(/(es|s)$/, "");
  return key.length >= 4 && stem(spoken) === stem(key);
}
