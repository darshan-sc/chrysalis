import Dexie, { Table } from "dexie";

export interface RawEvent {
  id: string;
  userId: string;
  timestamp: number;
  rawText: string;
  inputMode: "voice" | "text" | "quick_tap";
  context: {
    app?: string;
    timeOfDay?: "morning" | "afternoon" | "evening" | "night";
    sessionId?: string;
  };
}

export interface StructuredEvent {
  id: string;
  rawEventId: string;
  userId: string;
  extractedAt: number;
  trigger: { value: string; confidence: number } | null;
  thought: { value: string; confidence: number } | null;
  emotion: { value: string; confidence: number } | null;
  behavior: { value: string; confidence: number } | null;
  rewardType: { value: string; confidence: number } | null;
  embedding: number[];
  confirmed: boolean;
  modelVersion: string;
  loopType?: string;
}

export interface Loop {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  centroidEmbedding: number[];
  patterns: {
    triggers: string[];
    thoughts: string[];
    emotions: string[];
    behaviors: string[];
  };
  frequency: number;
  confidence: number;
  metrics: {
    interruptionRate: number;
    behaviorChangeRate: number;
  };
  archived: boolean;
  valuesAnchor?: string | null;
  valuesAnchorAsked?: boolean;
}

export interface ReinforcementEvent {
  id: string;
  userId: string;
  loopId: string;
  timestamp: number;
  triggered: boolean;
  interrupted: boolean;
  newBehaviorExecuted: boolean;
  interventionId: string | null;
}

export interface Intervention {
  id: string;
  userId: string;
  loopId: string;
  createdAt: number;
  type:
    | "reframe"
    | "action_override"
    | "exposure_protocol"
    | "identity_reinforcement";
  content: string;
  dismissed: boolean;
  actedOn: boolean;
  checkInAt?: number | null;
  checkInShown?: boolean;
}

export interface JournalEntry {
  id: string;
  userId: string;
  createdAt: number;
  prompt: string;
  response: string;
  entryType: "end_of_day" | "check_in" | "values_anchor";
  linkedLoopId?: string;
  linkedInterventionId?: string;
}

class ChrysalisDB extends Dexie {
  rawEvents!: Table<RawEvent>;
  structuredEvents!: Table<StructuredEvent>;
  loops!: Table<Loop>;
  reinforcementEvents!: Table<ReinforcementEvent>;
  interventions!: Table<Intervention>;
  journalEntries!: Table<JournalEntry>;

  constructor() {
    super("chrysalis");
    this.version(1).stores({
      rawEvents: "id, userId, timestamp",
      structuredEvents: "id, rawEventId, userId, extractedAt",
      loops: "id, userId, updatedAt",
      reinforcementEvents: "id, userId, loopId, timestamp",
      interventions: "id, userId, loopId, createdAt",
      journalEntries: "++id, userId, createdAt, entryType",
    });
    this.version(2).stores({
      rawEvents: "id, userId, timestamp",
      structuredEvents: "id, rawEventId, userId, extractedAt, modelVersion",
      loops: "id, userId, updatedAt",
      reinforcementEvents: "id, userId, loopId, timestamp",
      interventions: "id, userId, loopId, createdAt",
      journalEntries: "++id, userId, createdAt, entryType",
    }).upgrade(tx => {
      return tx.table("structuredEvents").toCollection().modify(ev => {
        if (!ev.modelVersion) ev.modelVersion = "openai-v1";
      });
    });
  }
}

export const db = new ChrysalisDB();

export const USER_ID = "local-user";
export const CURRENT_MODEL_VERSION = "gemini-v1";

function getTimeOfDay(): "morning" | "afternoon" | "evening" | "night" {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

export async function saveRawEvent(
  rawText: string,
  inputMode: "voice" | "text" | "quick_tap"
): Promise<RawEvent> {
  const event: RawEvent = {
    id: crypto.randomUUID(),
    userId: USER_ID,
    timestamp: Date.now(),
    rawText,
    inputMode,
    context: { timeOfDay: getTimeOfDay() },
  };
  await db.rawEvents.add(event);
  return event;
}

export async function saveStructuredEvent(
  e: Omit<StructuredEvent, "id" | "modelVersion"> & Partial<Pick<StructuredEvent, "modelVersion">>
): Promise<StructuredEvent> {
  const event = { ...e, id: crypto.randomUUID(), modelVersion: e.modelVersion ?? CURRENT_MODEL_VERSION };
  await db.structuredEvents.add(event);
  return event;
}

export async function confirmStructuredEvent(
  id: string,
  updates: Partial<StructuredEvent>
): Promise<void> {
  await db.structuredEvents.update(id, { ...updates, confirmed: true });
}

export async function saveLoop(loop: Omit<Loop, "id">): Promise<Loop> {
  const l = { ...loop, id: crypto.randomUUID() };
  await db.loops.add(l);
  return l;
}

export async function updateLoop(
  id: string,
  updates: Partial<Loop>
): Promise<void> {
  await db.loops.update(id, updates);
}

export async function saveIntervention(
  i: Omit<Intervention, "id">
): Promise<Intervention> {
  const intervention = { ...i, id: crypto.randomUUID() };
  await db.interventions.add(intervention);
  return intervention;
}

export async function saveReinforcementEvent(
  e: Omit<ReinforcementEvent, "id">
): Promise<void> {
  await db.reinforcementEvents.add({ ...e, id: crypto.randomUUID() });
}

export async function exportAllData() {
  const [rawEvents, structuredEvents, loops, reinforcementEvents, interventions, journalEntries] =
    await Promise.all([
      db.rawEvents.toArray(),
      db.structuredEvents.toArray(),
      db.loops.toArray(),
      db.reinforcementEvents.toArray(),
      db.interventions.toArray(),
      db.journalEntries.toArray(),
    ]);
  return { rawEvents, structuredEvents, loops, reinforcementEvents, interventions, journalEntries };
}

export async function clearAllData() {
  await Promise.all([
    db.rawEvents.clear(),
    db.structuredEvents.clear(),
    db.loops.clear(),
    db.reinforcementEvents.clear(),
    db.interventions.clear(),
    db.journalEntries.clear(),
  ]);
}
