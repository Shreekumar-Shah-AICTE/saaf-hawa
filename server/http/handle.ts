/**
 * The request boundary. Every API route is built with `handle`: it runs the request checks,
 * reads the body once (capped), decodes it with the route's input schema, and checks the
 * route's answer against its output schema before sending it. Routes never see the raw body.
 */
import type { z } from 'zod';
import { decodeJson } from '../../shared/schemas/json.js';
import { checkRequest, readCapped } from './guard.js';
import { STATUS, fail, json, type HeaderMap } from './respond.js';

/** What a route did, for the log line: outcome words and counts, never user text. */
export interface Handled {
  readonly response: Response;
  readonly outcome: string;
  readonly detail?: Readonly<Record<string, string>>;
}

/** A route's answer: data (checked again here) or a ready error response. */
export type RouteReply<O> =
  | {
      readonly ok: true;
      readonly data: O;
      readonly model: string;
      readonly outcome: string;
      readonly headers?: HeaderMap;
      readonly detail?: Readonly<Record<string, string>>;
    }
  | {
      readonly ok: false;
      readonly response: Response;
      readonly outcome: string;
      readonly detail?: Readonly<Record<string, string>>;
    };

export interface RouteSpec<I, O> {
  readonly input: z.ZodType<I>;
  readonly output: z.ZodType<O>;
  readonly maxBytes: number;
  readonly run: (input: I, request: Request) => Promise<RouteReply<O>>;
}

const rejected = (response: Response, outcome: string): Handled => ({ response, outcome });

/** Builds a route from its schemas and its work on already-validated input. */
export function handle<I, O>(spec: RouteSpec<I, O>): (request: Request) => Promise<Handled> {
  return async (request) => {
    const refused = checkRequest(request, spec.maxBytes);
    if (refused !== null) return rejected(refused, 'rejected');
    const body = await readCapped(request, spec.maxBytes);
    if (body === null) {
      return rejected(
        fail(STATUS.tooLarge, 'Request too large.', { fallback: false }),
        'too-large',
      );
    }
    const input = decodeJson(body, spec.input);
    if (!input.ok)
      return rejected(fail(STATUS.badRequest, 'Invalid input.'), `input-${input.error}`);
    const reply = await spec.run(input.value, request);
    if (!reply.ok) return reply;
    const output = spec.output.safeParse(reply.data);
    if (!output.success) {
      return rejected(fail(STATUS.badGateway, 'The answer failed its checks.'), 'output-schema');
    }
    const answer = { ok: true, data: output.data, model: reply.model };
    return {
      response: json(answer, STATUS.ok, reply.headers),
      outcome: reply.outcome,
      ...(reply.detail === undefined ? {} : { detail: reply.detail }),
    };
  };
}
