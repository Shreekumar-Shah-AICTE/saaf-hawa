import { describe, expect, it } from 'vitest';
import { SERVER_CONFIG } from './config.js';
import { readEnv } from './env.js';

describe('Server environment', () => {
  it('turns everything off when nothing is set', () => {
    expect(readEnv({})).toEqual({
      geminiApiKey: null,
      models: SERVER_CONFIG.defaultModels,
      redis: null,
      salt: null,
    });
  });

  it('reads keys, a clean model chain and either store naming', () => {
    const env = readEnv({
      GEMINI_API_KEY: ' key ',
      GEMINI_MODELS: 'model-a, BAD MODEL ,model-b',
      RATE_LIMIT_SALT: 'a-salt-of-sixteen+',
      KV_REST_API_URL: 'https://kv.example',
      KV_REST_API_TOKEN: 'kv-token',
    });
    expect(env).toEqual({
      geminiApiKey: 'key',
      models: ['model-a', 'model-b'],
      redis: { url: 'https://kv.example', token: 'kv-token' },
      salt: 'a-salt-of-sixteen+',
    });
    const upstash = readEnv({
      UPSTASH_REDIS_REST_URL: 'https://up.example',
      UPSTASH_REDIS_REST_TOKEN: 'up-token',
      KV_REST_API_URL: 'https://kv.example',
    });
    expect(upstash.redis).toEqual({ url: 'https://up.example', token: 'up-token' });
  });

  it('refuses a short salt and treats blank values as missing', () => {
    expect(readEnv({ RATE_LIMIT_SALT: 'short' }).salt).toBeNull();
    expect(readEnv({ GEMINI_API_KEY: '   ', GEMINI_MODELS: '' })).toMatchObject({
      geminiApiKey: null,
      models: SERVER_CONFIG.defaultModels,
    });
    expect(readEnv({ UPSTASH_REDIS_REST_URL: 'https://up.example' }).redis).toBeNull();
  });
});
