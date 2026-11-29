/**
 * Gemini calls with structured JSON output. Models are tried in order inside one deadline;
 * an answer that fails its checks moves on to the next model while time is left.
 */
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Result } from '../../shared/schemas/result.js';
import { SERVER_CONFIG } from './config.js';

export interface ModelRequest {
  readonly system: string;
  readonly prompt: string;
  /** JSON Schema of the answer (from zod). */
  readonly schema: unknown;
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
}

/** Calls one model and returns its raw text. */
export type ModelCall = (model: string, request: ModelRequest) => Promise<string>;

/** The real Gemini caller: default temperature, low thinking, JSON only. */
export function geminiCaller(apiKey: string): ModelCall {
  const ai = new GoogleGenAI({ apiKey });
  return async (model, request) => {
    const response = await ai.models.generateContent({
      model,
      contents: request.prompt,
      config: {
        systemInstruction: request.system,
        responseMimeType: 'application/json',
        responseJsonSchema: request.schema,
        temperature: SERVER_CONFIG.temperature,
        maxOutputTokens: request.maxOutputTokens,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: request.signal,
      },
    });
    return response.text ?? '';
  };
}

/** Why an answer was refused: not JSON, wrong shape, or failed a code check. */
export type Rejection = 'json' | 'schema' | 'guard';

/** `budget`: not tried, because too little of the request's time was left. */
export type AttemptOutcome = 'ok' | 'error' | 'timeout' | 'budget' | Rejection;

export interface Attempt<T> {
  readonly outcome: AttemptOutcome;
  readonly model: string;
  readonly value?: T;
  /** HTTP status of a provider error (for example 429), for the logs. */
  readonly status?: number;
}

export interface AttemptParams<T> {
  readonly models: readonly string[];
  readonly call: ModelCall;
  readonly request: Omit<ModelRequest, 'signal'>;
  /** Decodes and checks the raw answer; the error names the check that failed. */
  readonly accept: (text: string) => Result<T, Rejection>;
  /** Longest single call. */
  readonly timeoutMs: number;
  /** No call starts with less time than this left before the deadline. */
  readonly minAttemptMs: number;
  /** Clock time by which every attempt has ended. */
  readonly deadline: number;
  readonly now: () => number;
}

/** Rejects when the signal aborts, so a call that ignores its signal still ends on time. */
const whenAborted = (signal: AbortSignal): Promise<never> =>
  new Promise((_resolve, reject) => {
    signal.addEventListener(
      'abort',
      () => {
        reject(new Error('Model call timed out.'));
      },
      { once: true },
    );
  });

const statusOf = (error: unknown): { status?: number } =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  typeof error.status === 'number'
    ? { status: error.status }
    : {};

async function attempt<T>(
  model: string,
  params: AttemptParams<T>,
  timeoutMs: number,
): Promise<Attempt<T>> {
  const signal = AbortSignal.timeout(timeoutMs);
  let text: string;
  try {
    text = await Promise.race([
      params.call(model, { ...params.request, signal }),
      whenAborted(signal),
    ]);
  } catch (error) {
    return { outcome: signal.aborted ? 'timeout' : 'error', model, ...statusOf(error) };
  }
  const checked = params.accept(text);
  return checked.ok
    ? { outcome: 'ok', model, value: checked.value }
    : { outcome: checked.error, model };
}

/** Tries the models in order within the deadline; returns every attempt (the last may be ok). */
export async function firstValid<T>(params: AttemptParams<T>): Promise<readonly Attempt<T>[]> {
  const attempts: Attempt<T>[] = [];
  for (const model of params.models.slice(0, SERVER_CONFIG.maxModelAttempts)) {
    const timeoutMs = Math.min(params.timeoutMs, params.deadline - params.now());
    const result: Attempt<T> =
      timeoutMs < params.minAttemptMs
        ? { outcome: 'budget', model }
        : await attempt(model, params, timeoutMs);
    attempts.push(result);
    if (result.outcome === 'ok' || result.outcome === 'budget') break;
  }
  return attempts;
}

/** "model:outcome" per attempt, with the provider's status code when there was one. O(n). */
export const describeAttempts = <T>(attempts: readonly Attempt<T>[]): string =>
  attempts
    .map(({ model, outcome, status }) =>
      status === undefined ? `${model}:${outcome}` : `${model}:${outcome}-${String(status)}`,
    )
    .join(',');
