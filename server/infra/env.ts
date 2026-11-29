/**
 * Server environment, validated once. Missing settings are not errors: without a model key or a
 * salt the AI stays off (503, the browser uses its rules); without Upstash the limits live in memory.
 */
import { z } from 'zod';
import { SERVER_CONFIG } from './config.js';

const optional = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const EnvSchema = z.object({
  GEMINI_API_KEY: optional,
  GEMINI_MODELS: optional,
  RATE_LIMIT_SALT: optional,
  UPSTASH_REDIS_REST_URL: optional,
  UPSTASH_REDIS_REST_TOKEN: optional,
  KV_REST_API_URL: optional,
  KV_REST_API_TOKEN: optional,
});
type ParsedEnv = z.infer<typeof EnvSchema>;

export interface ServerEnv {
  readonly geminiApiKey: string | null;
  readonly models: readonly string[];
  readonly redis: { readonly url: string; readonly token: string } | null;
  /** Its own secret, never another credential; null when missing or too short. */
  readonly salt: string | null;
}

const MODEL_ID = /^[a-z0-9][a-z0-9.-]{2,60}$/u;

function modelsFrom(list: string | undefined): readonly string[] {
  const models = (list ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => MODEL_ID.test(id));
  return models.length > 0 ? models : SERVER_CONFIG.defaultModels;
}

/** Upstash names first, then the names the Vercel Marketplace integration sets. */
function redisFrom(env: ParsedEnv): ServerEnv['redis'] {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url !== undefined && token !== undefined ? { url, token } : null;
}

/** Reads the settings this function needs; never throws on missing values. O(1). */
export function readEnv(source: Readonly<Record<string, string | undefined>>): ServerEnv {
  const env = EnvSchema.parse(source);
  const salt = env.RATE_LIMIT_SALT ?? '';
  return {
    geminiApiKey: env.GEMINI_API_KEY ?? null,
    models: modelsFrom(env.GEMINI_MODELS),
    redis: redisFrom(env),
    salt: salt.length >= SERVER_CONFIG.minSaltLength ? salt : null,
  };
}
