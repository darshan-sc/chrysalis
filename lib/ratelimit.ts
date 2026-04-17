import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type LimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

const hasUpstash =
  !!process.env.UPSTASH_REDIS_REST_URL &&
  !!process.env.UPSTASH_REDIS_REST_TOKEN;

const realRatelimit = hasUpstash
  ? new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(10, "1 m"),
    })
  : null;

export const ratelimit = {
  async limit(identifier: string): Promise<LimitResult> {
    if (realRatelimit) {
      return realRatelimit.limit(identifier);
    }
    // No-op when Upstash creds missing — self-host / dev without Redis
    return { success: true, limit: 10, remaining: 10, reset: 0 };
  },
};
