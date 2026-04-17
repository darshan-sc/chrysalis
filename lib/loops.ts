import {
  db,
  USER_ID,
  CURRENT_MODEL_VERSION,
  saveLoop,
  updateLoop,
  type StructuredEvent,
  type Loop,
} from "./db";

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function avg(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const dim = vectors[0].length;
  const result = new Array(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) result[i] += v[i];
  }
  return result.map((x) => x / vectors.length);
}

const SIMILARITY_THRESHOLD = 0.60;
const MIN_CLUSTER_SIZE = 3;

export async function runLoopDetection(): Promise<Loop[]> {
  const events = await db.structuredEvents
    .where("userId")
    .equals(USER_ID)
    .toArray();

  const currentVersionEvents = events.filter(e =>
    (e.modelVersion ?? "openai-v1") === CURRENT_MODEL_VERSION
  );

  console.log(`[loops] ${currentVersionEvents.length}/${events.length} events at current model version`);
  if (currentVersionEvents.length < MIN_CLUSTER_SIZE) { console.log(`[loops] not enough events (need ${MIN_CLUSTER_SIZE})`); return []; }

  const withEmbeddings = currentVersionEvents.filter((e) => e.embedding?.length > 0);
  console.log(`[loops] events with embeddings: ${withEmbeddings.length}`);
  if (withEmbeddings.length < MIN_CLUSTER_SIZE) { console.log(`[loops] not enough embedded events`); return []; }

  // Group events into clusters by similarity to centroid
  const clusters: StructuredEvent[][] = [];

  for (const event of withEmbeddings) {
    let bestCluster: StructuredEvent[] | null = null;
    let bestSim = SIMILARITY_THRESHOLD;
    for (const cluster of clusters) {
      const centroid = avg(cluster.map((e) => e.embedding));
      const sim = cosine(event.embedding, centroid);
      console.log(`[loops] sim=${sim.toFixed(3)} threshold=${SIMILARITY_THRESHOLD}`);
      if (sim >= bestSim) { bestSim = sim; bestCluster = cluster; }
    }
    if (bestCluster) bestCluster.push(event);
    else clusters.push([event]);
  }

  console.log(`[loops] clusters formed: ${clusters.map(c => c.length).join(", ")}`);
  const significantClusters = clusters.filter(
    (c) => c.length >= MIN_CLUSTER_SIZE
  );
  console.log(`[loops] significant clusters (≥${MIN_CLUSTER_SIZE}): ${significantClusters.length}`);

  const existingLoops = await db.loops
    .where("userId")
    .equals(USER_ID)
    .toArray();

  const result: Loop[] = [];

  for (const cluster of significantClusters) {
    const centroid = avg(cluster.map((e) => e.embedding));
    const patterns = extractPatterns(cluster);

    // Match to existing loop by centroid similarity
    let matched = existingLoops.find(
      (l) =>
        l.centroidEmbedding?.length > 0 &&
        cosine(l.centroidEmbedding, centroid) >= SIMILARITY_THRESHOLD
    );

    if (matched) {
      const reinforcements = await db.reinforcementEvents
        .where("loopId")
        .equals(matched.id)
        .toArray();
      const interrupted = reinforcements.filter((r) => r.interrupted).length;
      const total = reinforcements.length || 1;

      await updateLoop(matched.id, {
        centroidEmbedding: centroid,
        patterns,
        frequency: cluster.length,
        updatedAt: Date.now(),
        metrics: {
          interruptionRate: interrupted / total,
          behaviorChangeRate: reinforcements.filter((r) => r.newBehaviorExecuted)
            .length / total,
        },
      });
      result.push({ ...matched, frequency: cluster.length, patterns });
    } else {
      const loop = await saveLoop({
        userId: USER_ID,
        name: generateLoopName(patterns),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        centroidEmbedding: centroid,
        patterns,
        frequency: cluster.length,
        confidence: clusterCohesion(cluster),
        metrics: { interruptionRate: 0, behaviorChangeRate: 0 },
        archived: false,
      });
      result.push(loop);
    }
  }

  return result;
}

function extractPatterns(events: StructuredEvent[]) {
  const collect = (
    key: "trigger" | "thought" | "emotion" | "behavior"
  ): string[] =>
    [
      ...new Set(
        events
          .map((e) => e[key])
          .filter((f): f is { value: string; confidence: number } => f != null && typeof f === "object" && f.confidence >= 0.6)
          .map((f) => f.value)
      ),
    ];

  return {
    triggers: collect("trigger"),
    thoughts: collect("thought"),
    emotions: collect("emotion"),
    behaviors: collect("behavior"),
  };
}

function generateLoopName(patterns: Loop["patterns"]): string {
  const emotion = patterns.emotions[0];
  const behavior = patterns.behaviors[0];
  if (emotion && behavior) return `${capitalize(emotion)} → ${capitalize(behavior)} Loop`;
  if (behavior) return `${capitalize(behavior)} Loop`;
  if (emotion) return `${capitalize(emotion)} Loop`;
  return "Unnamed Loop";
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function clusterCohesion(events: StructuredEvent[]): number {
  if (events.length < 2) return 1;
  const centroid = avg(events.map((e) => e.embedding));
  const sims = events.map((e) => cosine(e.embedding, centroid));
  return sims.reduce((a, b) => a + b, 0) / sims.length;
}

export function findMatchingLoop(
  loops: Loop[],
  embedding: number[]
): Loop | null {
  if (!embedding?.length) return null;
  let best: Loop | null = null;
  let bestSim = SIMILARITY_THRESHOLD;
  for (const loop of loops) {
    if (!loop.centroidEmbedding?.length) continue;
    const sim = cosine(embedding, loop.centroidEmbedding);
    if (sim > bestSim) {
      bestSim = sim;
      best = loop;
    }
  }
  return best;
}
