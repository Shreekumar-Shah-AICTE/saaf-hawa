/** Vercel Function: POST /api/air. Live readings for one place; no model involved. */
import { createAirRoute } from '../server/routes/air.js';
import { liveAirDeps } from '../server/routes/deps.js';

export default { fetch: createAirRoute(liveAirDeps(process.env)) };
