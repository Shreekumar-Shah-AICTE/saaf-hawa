/**
 * Answer cache on Upstash Redis. It stores the checked answer as JSON text, and every read is
 * checked again by the caller before use. A miss or a store error only costs a model call;
 * errors are logged.
 */
import type { Redis } from '@upstash/redis';
import { SERVER_CONFIG } from './config.js';
import { errorFields, type Logger } from './log.js';

/** The two Redis calls the cache needs, so tests can pass a small fake. */
export type KeyValueStore = Pick<Redis, 'get' | 'set'>;

export interface AnswerCache {
  get(key: string): Promise<string | null>;
  set(key: string, text: string): Promise<void>;
}

/** Where entries live and how long they last. */
export interface CacheScope {
  readonly namespace: string;
  readonly ttlSeconds: number;
}

/** Needs a client made with `automaticDeserialization: false`, so values come back as text. O(1). */
export function upstashCache(redis: KeyValueStore, log: Logger, scope: CacheScope): AnswerCache {
  const prefix = `${SERVER_CONFIG.keyPrefix}:${scope.namespace}:`;
  return {
    async get(key) {
      try {
        const value: unknown = await redis.get(prefix + key);
        return typeof value === 'string' ? value : null;
      } catch (error) {
        log.warn('cache-read-error', errorFields(error));
        return null;
      }
    },
    async set(key, text) {
      try {
        await redis.set(prefix + key, text, { ex: scope.ttlSeconds });
      } catch (error) {
        log.warn('cache-write-error', errorFields(error));
      }
    },
  };
}
