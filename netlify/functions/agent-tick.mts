import type { Config } from '@netlify/functions';
import { runAgentTurn } from './api.mts';

export default async () => {
  // One bounded agent turn per schedule invocation. This avoids an unbounded loop
  // and respects Netlify's scheduled-function execution limit.
  const result = await runAgentTurn(false);
  console.log('AI ROOM scheduled tick:', JSON.stringify(result));
  return new Response('ok');
};

export const config: Config = { schedule: '*/5 * * * *' };
