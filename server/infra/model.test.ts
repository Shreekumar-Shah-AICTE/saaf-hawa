import { describe, expect, it, vi } from 'vitest';
import { err, ok } from '../../shared/schemas/result.js';
import {
  describeAttempts,
  firstValid,
  geminiCaller,
  type AttemptParams,
  type ModelCall,
} from './model.js';

const calls = vi.hoisted(() => [] as unknown[]);

vi.mock('@google/genai', () => ({
  ThinkingLevel: { LOW: 'LOW' },
  GoogleGenAI: class {
    readonly models = {
      generateContent: (params: { contents: string }) => {
        calls.push(params);
        return Promise.resolve({ text: params.contents === 'empty' ? undefined : '{"a":1}' });
      },
    };
  },
}));

const REQUEST = { system: 'sys', prompt: 'hello', schema: { type: 'object' }, maxOutputTokens: 99 };

describe('Gemini caller', () => {
  it('asks for JSON with the schema, the default temperature and low thinking', async () => {
    const signal = AbortSignal.timeout(1_000);
    const call = geminiCaller('key');
    expect(await call('gemini-test', { ...REQUEST, signal })).toBe('{"a":1}');
    expect(calls[0]).toEqual({
      model: 'gemini-test',
      contents: 'hello',
      config: {
        systemInstruction: 'sys',
        responseMimeType: 'application/json',
        responseJsonSchema: { type: 'object' },
        temperature: 1,
        maxOutputTokens: 99,
        thinkingConfig: { thinkingLevel: 'LOW' },
        abortSignal: signal,
      },
    });
    expect(await call('gemini-test', { ...REQUEST, prompt: 'empty', signal })).toBe('');
  });
});

function params(
  call: ModelCall,
  extra: Partial<AttemptParams<string>> = {},
): AttemptParams<string> {
  return {
    models: ['one', 'two', 'three'],
    call,
    request: REQUEST,
    accept: (text) => (text === 'good' ? ok(text) : err(text === 'bad' ? 'guard' : 'json')),
    timeoutMs: 1_000,
    minAttemptMs: 10,
    deadline: Date.now() + 5_000,
    now: Date.now,
    ...extra,
  };
}

describe('Model chain', () => {
  it('stops at the first checked answer', async () => {
    const call = vi.fn<ModelCall>().mockResolvedValue('good');
    const attempts = await firstValid(params(call));
    expect(attempts).toEqual([{ outcome: 'ok', model: 'one', value: 'good' }]);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('moves on after a failed check and tries at most two models', async () => {
    const call = vi.fn<ModelCall>().mockResolvedValueOnce('bad').mockResolvedValueOnce('???');
    const attempts = await firstValid(params(call));
    expect(describeAttempts(attempts)).toBe('one:guard,two:json');
  });

  it('records provider errors with their status, and timeouts', async () => {
    const failing = vi
      .fn<ModelCall>()
      .mockRejectedValue(Object.assign(new Error('quota'), { status: 429 }));
    expect(describeAttempts(await firstValid(params(failing)))).toBe('one:error-429,two:error-429');
    const plain = vi.fn<ModelCall>().mockRejectedValue('no status');
    expect(describeAttempts(await firstValid(params(plain)))).toBe('one:error,two:error');
    const hanging: ModelCall = () => new Promise<string>(() => undefined);
    const slow = await firstValid(params(hanging, { timeoutMs: 20, models: ['one'] }));
    expect(describeAttempts(slow)).toBe('one:timeout');
  });

  it('does not start a call without enough time left', async () => {
    const call = vi.fn<ModelCall>();
    const attempts = await firstValid(params(call, { deadline: Date.now() + 5 }));
    expect(attempts).toEqual([{ outcome: 'budget', model: 'one' }]);
    expect(call).not.toHaveBeenCalled();
  });
});
