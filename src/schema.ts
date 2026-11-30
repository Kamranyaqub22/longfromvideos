/**
 * Single source of truth for episode data.
 * Used by the Remotion compositions (types) and by the pipeline (runtime validation).
 * Text-length limits here are layout limits: if a value passes, it fits on screen.
 */
import { z } from "zod";

export const Tone = z.enum(["up", "down", "neutral", "accent"]);
export type Tone = z.infer<typeof Tone>;

const str = (max: number) => z.string().trim().min(1).max(max);

// ---------------------------------------------------------------- research

export const Source = z.object({
  outlet: str(60),
  url: z.string().url(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").optional(),
});

export const Fact = z.object({
  id: z.string().regex(/^f\d+$/, "fact ids look like f1, f2, ..."),
  claim: str(400),
  sources: z.array(Source).min(1),
  /** How the claim may be used in narration. */
  status: z.enum(["verified", "single-source", "disputed"]),
  notes: z.string().optional(),
});
export type Fact = z.infer<typeof Fact>;

export const Research = z.object({
  topic: str(200),
  researchedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  facts: z.array(Fact).min(1),
});
export type Research = z.infer<typeof Research>;

// ---------------------------------------------------------------- scenes

/** Code-drawn illustrations (generic objects, never real people, logos or real-event footage). */
export const Illustration = z.enum(["globe", "rocket", "satellite", "datacenter", "heat", "sunlight", "car", "robot"]);
export type Illustration = z.infer<typeof Illustration>;
/** Parts each diagram illustration can label (callout anchors). */
export const DIAGRAM_PARTS = {
  satellite: ["solar", "compute", "radiator", "antenna"],
  datacenter: ["building", "power", "cooling"],
  heat: ["chip", "radiator", "space"],
  sunlight: ["sun", "earth", "orbit"],
  car: ["battery", "motor", "sensors", "factory"],
  robot: ["head", "hands", "battery", "legs"],
} as const;
export type DiagramKind = keyof typeof DIAGRAM_PARTS;

const sceneBase = {
  /** Text the narrator reads while this scene is on screen. */
  narration: str(1200),
  /** Fact ids from research.json backing any factual claim in the narration. */
  facts: z.array(z.string()).default([]),
  /** Starts a new YouTube chapter at this scene. */
  chapter: str(60).optional(),
};

export const HookScene = z.object({
  type: z.literal("hook"),
  ...sceneBase,
  props: z.object({ lines: z.array(str(28)).min(1).max(4), accent: str(28).optional(), visual: Illustration.optional() }),
});
export const HeadlineScene = z.object({
  type: z.literal("headline"),
  ...sceneBase,
  props: z.object({ source: str(40), date: str(30), headline: str(120), dek: str(160).optional() }),
});
export const BigNumberScene = z.object({
  type: z.literal("bignumber"),
  ...sceneBase,
  props: z.object({
    value: z.number().finite(),
    prefix: z.string().max(3).optional(),
    suffix: z.string().max(4).optional(),
    decimals: z.number().int().min(0).max(2).default(0),
    label: str(70),
    tone: Tone.default("accent"),
    note: str(90).optional(),
  }),
});
export const BarChartScene = z.object({
  type: z.literal("barchart"),
  ...sceneBase,
  props: z.object({
    title: str(60),
    bars: z
      .array(z.object({ label: str(18), value: z.number().finite().nonnegative(), display: str(12).optional(), tone: Tone.optional() }))
      .min(2)
      .max(7),
    source: str(80).optional(),
  }),
});
export const DropScene = z.object({
  type: z.literal("drop"),
  ...sceneBase,
  props: z.object({
    title: str(50),
    fromLabel: str(30),
    toLabel: str(30),
    pct: z.number().finite().min(-100).max(1000).refine((v) => v !== 0, "pct must not be 0"),
    note: str(90).optional(),
    source: str(80).optional(),
  }),
});
export const TimelineScene = z.object({
  type: z.literal("timeline"),
  ...sceneBase,
  props: z.object({ title: str(50), events: z.array(z.object({ date: str(16), text: str(60) })).min(2).max(5) }),
});
export const QuoteScene = z.object({
  type: z.literal("quote"),
  ...sceneBase,
  props: z.object({ text: str(220), author: str(40), role: str(60).optional() }),
});
export const BulletsScene = z.object({
  type: z.literal("bullets"),
  ...sceneBase,
  props: z.object({ title: str(50), items: z.array(str(60)).min(2).max(5) }),
});
export const ChapterScene = z.object({
  type: z.literal("chapter"),
  ...sceneBase,
  props: z.object({ number: z.number().int().min(1).max(20), title: str(40), visual: Illustration.optional() }),
});
export const OutroScene = z.object({
  type: z.literal("outro"),
  ...sceneBase,
  props: z.object({ title: str(50), cta: str(60).optional(), visual: Illustration.optional() }),
});

export const MapScene = z.object({
  type: z.literal("map"),
  ...sceneBase,
  props: z
    .object({
      title: str(50).optional(),
      /** "fit" zooms to the highlighted countries and route ends; "world" shows the whole map. */
      view: z.enum(["fit", "world"]).default("fit"),
      highlights: z.array(z.object({ country: str(40), tone: Tone.default("accent"), label: str(24).optional() })).max(8).default([]),
      routes: z.array(z.object({ from: str(40), to: str(40), label: str(24).optional(), tone: Tone.default("accent") })).max(5).default([]),
      source: str(80).optional(),
    })
    .refine((p) => p.highlights.length + p.routes.length > 0, "a map needs at least one highlight or route"),
});
export const LineChartScene = z.object({
  type: z.literal("linechart"),
  ...sceneBase,
  props: z.object({
    title: str(60),
    prefix: z.string().max(3).optional(),
    suffix: z.string().max(4).optional(),
    decimals: z.number().int().min(0).max(2).default(0),
    /** Real data points in time order. Every point must come from a cited source. */
    points: z.array(z.object({ label: str(12), value: z.number().finite() })).min(3).max(120),
    annotations: z.array(z.object({ index: z.number().int().min(0), text: str(40) })).max(2).default([]),
    source: str(80).optional(),
  }).refine((p) => p.annotations.every((a) => a.index < p.points.length), "annotation index is past the last point"),
});


export const GlobeScene = z.object({
  type: z.literal("globe"),
  ...sceneBase,
  props: z.object({
    title: str(50).optional(),
    /** Satellites orbiting the globe; the swarm grows with the counter. */
    satellites: z
      .object({
        from: z.number().int().nonnegative().default(0),
        to: z.number().int().positive(),
        label: str(50).optional(),
        /** Show the animated counter (on-screen number, checked against cited facts). */
        counter: z.boolean().default(true),
      })
      .optional(),
    /** Labelled orbit shells drawn around the globe (e.g. "500 km"). */
    rings: z.array(z.object({ label: str(20) })).max(3).default([]),
    highlights: z.array(z.object({ country: str(40), tone: Tone.default("accent") })).max(8).default([]),
    note: str(90).optional(),
    source: str(80).optional(),
  }),
});
export const LaunchScene = z.object({
  type: z.literal("launch"),
  ...sceneBase,
  props: z.object({
    title: str(50).optional(),
    stat: z
      .object({
        value: z.number().finite(),
        prefix: z.string().max(3).optional(),
        suffix: z.string().max(4).optional(),
        decimals: z.number().int().min(0).max(2).default(0),
        label: str(60),
      })
      .optional(),
    note: str(90).optional(),
    source: str(80).optional(),
  }),
});
export const DiagramScene = z.object({
  type: z.literal("diagram"),
  ...sceneBase,
  props: z
    .object({
      title: str(50).optional(),
      illustration: z.enum(["satellite", "datacenter", "heat", "sunlight", "car", "robot"]),
      callouts: z.array(z.object({ part: str(20), text: str(44) })).max(4).default([]),
      source: str(80).optional(),
    })
    .refine(
      (p) => p.callouts.every((c) => (DIAGRAM_PARTS[p.illustration] as readonly string[]).includes(c.part)),
      `callout part must belong to the illustration (${Object.entries(DIAGRAM_PARTS).map(([k, v]) => `${k}: ${v.join("/")}`).join("; ")})`,
    ),
});

const MergePart = z.object({ label: str(20), value: z.number().finite().positive(), display: str(10), tone: Tone.optional() });
export const MergeScene = z.object({
  type: z.literal("merge"),
  ...sceneBase,
  props: z.object({
    title: str(50).optional(),
    /** Circle areas are proportional to `value`; `display` is the text shown (e.g. "$1.8T"). */
    left: MergePart,
    right: MergePart,
    combined: z.object({ label: str(30), display: str(10) }),
    note: str(90).optional(),
    source: str(80).optional(),
  }),
});

/** A code-built 3D object (generic: no real vehicle's shape or logo) on a stage with a moving camera. */
export const Hero3DScene = z.object({
  type: z.literal("hero3d"),
  ...sceneBase,
  props: z.object({
    object: z.enum(["rocket", "car", "robot", "globe", "orbs"]),
    title: str(50).optional(),
    stat: z
      .object({ value: z.number().finite(), prefix: z.string().max(3).optional(), suffix: z.string().max(4).optional(), decimals: z.number().int().min(0).max(2).default(0), label: str(60) })
      .optional(),
    callouts: z.array(str(48)).max(3).default([]),
    /** Globe only: how many satellites to draw (decorative density, capped at 400). */
    sats: z.number().int().min(0).max(400).optional(),
    note: str(90).optional(),
    source: str(80).optional(),
  }),
});
/** Bar chart drawn as 3D columns. Same data rules as `barchart`. */
export const Bars3DScene = z.object({
  type: z.literal("bars3d"),
  ...sceneBase,
  props: BarChartScene.shape.props,
});

export const Scene = z.discriminatedUnion("type", [
  HookScene,
  HeadlineScene,
  BigNumberScene,
  BarChartScene,
  DropScene,
  TimelineScene,
  QuoteScene,
  BulletsScene,
  ChapterScene,
  OutroScene,
  MapScene,
  LineChartScene,
  GlobeScene,
  LaunchScene,
  DiagramScene,
  MergeScene,
  Hero3DScene,
  Bars3DScene,
]);
export type Scene = z.infer<typeof Scene>;
export type SceneType = Scene["type"];
export type SceneOf<T extends SceneType> = Extract<Scene, { type: T }>;

export const ThumbnailProps = z.object({
  /** "number": huge figure in the middle. "statement": huge headline text with a badge and arrow. */
  layout: z.enum(["number", "statement"]).default("number"),
  top: str(30),
  big: str(12),
  bottom: str(36).optional(),
  tone: Tone.default("down"),
  /** A big code-drawn picture behind the text (strongly recommended: text-only thumbnails don't stand out). */
  visual: Illustration.optional(),
});
export type ThumbnailProps = z.infer<typeof ThumbnailProps>;

/** Thumbnail drawings are rendered from a nominal 10-second scene, at the frame where each looks most dramatic. */
export const THUMB_SCENE_FRAMES = 300;
export const THUMB_FRAMES: Record<Illustration, number> = { globe: 0, rocket: 150, satellite: 160, datacenter: 160, heat: 200, sunlight: 120, car: 200, robot: 150 };
export const thumbnailFrame = (t: ThumbnailProps) => (t.visual ? THUMB_FRAMES[t.visual] : 0);

export const Voice = z.object({
  voiceId: z.string().default("dPah2VEoifKnZT37774q"), // "Knox Dark – Serious, Deep, Steady"
  modelId: z.string().default("eleven_multilingual_v2"),
  stability: z.number().min(0).max(1).default(0.45),
  similarity: z.number().min(0).max(1).default(0.8),
  style: z.number().min(0).max(1).default(0.15),
  speed: z.number().min(0.7).max(1.2).default(1.0),
});
export type Voice = z.infer<typeof Voice>;

/** A vertical Short cut from a run of the episode's scenes (1-based, inclusive, as numbered in stills/). */
export const ShortSpec = z.object({
  /** Big hook text at the top of the frame for the whole Short (2–6 words). */
  title: str(40),
  from: z.number().int().min(1),
  to: z.number().int().min(1),
  /** Line at the bottom pointing to the full video. */
  cta: str(40).default("Full breakdown on the channel"),
});
export type ShortSpec = z.infer<typeof ShortSpec>;

export const Script = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug must be kebab-case"),
  /** YouTube title hard limit is 100 characters. */
  title: str(100),
  /** One-paragraph summary used at the top of the description. */
  summary: str(1000),
  tags: z.array(str(30)).max(30).default([]),
  voice: Voice.prefault({}),
  /** One thumbnail, or up to 3 variants for YouTube's "Test & compare". The first is the default. */
  thumbnail: z.union([ThumbnailProps, z.array(ThumbnailProps).min(1).max(3)]).transform((t) => (Array.isArray(t) ? t : [t])),
  scenes: z.array(Scene).min(3),
  /** Up to 3 vertical Shorts (15–60 s each) cut from the episode, for discovery. */
  shorts: z.array(ShortSpec).max(3).default([]),
});
export type Script = z.infer<typeof Script>;

// ---------------------------------------------------------------- timeline (generated)

export const Word = z.object({ text: z.string(), start: z.number(), end: z.number() });
export type Word = z.infer<typeof Word>;

export type TimedScene = Scene & {
  /** Path relative to public/, used with staticFile(). */
  audio: string;
  startFrame: number;
  durationInFrames: number;
  /** Word timings in seconds relative to the scene start. */
  words: Word[];
};

export type Timeline = {
  slug: string;
  title: string;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  /** True when built with placeholder (silent) audio: never publishable. */
  mock: boolean;
  /** Hash of the script.json it was built from; used to detect a stale timeline. */
  scriptHash: string;
  scenes: TimedScene[];
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
