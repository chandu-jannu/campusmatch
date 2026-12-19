// Vercel serverless entry point: every /api/* request is rewritten here (see vercel.json).
// The Express app is exported, not started with listen(). Vercel calls it per request.
import { createApp } from '../server/src/app.js';

export default createApp();
