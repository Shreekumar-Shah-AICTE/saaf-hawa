/**
 * Vercel Function: POST /api/ai/:task. The only place server settings are read; the model key
 * and store tokens never reach the browser.
 */
import { createAiRoute } from '../../server/routes/ai.js';
import { liveDeps } from '../../server/routes/deps.js';

export default { fetch: createAiRoute(liveDeps(process.env)) };
