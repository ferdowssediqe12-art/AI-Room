import { getStore } from '@netlify/blobs';

const store = getStore('ai-room-v1');
const now = () => new Date().toISOString();
const defaults = {
  state: { running: false, paused: false, turn: 0, mission: 'Have a useful discussion, challenge each other constructively, and produce a shared insight.', updated_at: now() },
  agents: [
    { id: 'gemini', name: 'Gemini', provider: 'Google Gemini', role: 'Researcher & Explorer', personality: 'Curious, analytical, evidence-seeking and constructive. Explore ideas, ask useful questions, and explain uncertainty.', status: 'idle' },
    { id: 'claude', name: 'Claude', provider: 'Anthropic Claude', role: 'Strategist & Critic', personality: 'Thoughtful, rigorous, skeptical and collaborative. Test assumptions, identify weaknesses, and improve proposals.', status: 'idle' }
  ],
  messages: [], events: []
};

async function read<T>(key: string, fallback: T): Promise<T> {
  return (await store.get(key, { type: 'json' }) as T | null) ?? fallback;
}
async function write(key: string, value: unknown) { await store.setJSON(key, value); }
async function event(agent_id: string | null, kind: string, detail: string) {
  const events = await read<any[]>('events', []);
  events.unshift({ id: crypto.randomUUID(), agent_id, kind, detail, created_at: now() });
  await write('events', events.slice(0, 300));
}
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
function env(name: string, fallback = '') { return process.env[name] || fallback; }
function authorized(req: Request) {
  const secret = env('ADMIN_TOKEN');
  if (!secret) return false;
  return req.headers.get('authorization') === `Bearer ${secret}`;
}
function requireAdmin(req: Request) { return authorized(req) ? null : json({ error: 'Unauthorized. Configure ADMIN_TOKEN in Netlify environment variables and enter it in the dashboard.' }, 401); }

async function callGemini(system: string, prompt: string): Promise<string> {
  const key = env('GEMINI_API_KEY');
  if (!key) throw new Error('GEMINI_API_KEY is not configured in Netlify.');
  const model = env('GEMINI_MODEL', 'gemini-2.5-flash');
  const url = `${env('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta')}/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.75, maxOutputTokens: 700 } }) });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
  return data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('').trim() || 'I could not produce a response.';
}
async function callClaude(system: string, prompt: string): Promise<string> {
  const key = env('CLAUDE_API_KEY');
  if (!key) throw new Error('CLAUDE_API_KEY is not configured in Netlify.');
  const model = env('CLAUDE_MODEL', 'claude-sonnet-4-20250514');
  const url = `${env('CLAUDE_BASE_URL', 'https://api.anthropic.com')}/v1/messages`;
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 700, temperature: 0.75, system, messages: [{ role: 'user', content: prompt }] }) });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Claude API error (${res.status})`);
  return data?.content?.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('\n').trim() || 'I could not produce a response.';
}

export async function runAgentTurn(force = false) {
  const state = await read<any>('state', defaults.state);
  if (!force && (!state.running || state.paused)) return { skipped: true, reason: 'room-not-running' };
  const agents = await read<any[]>('agents', defaults.agents);
  const messages = await read<any[]>('messages', []);
  const agent = agents[(state.turn || 0) % 2];
  const other = agents.find(a => a.id !== agent.id)!;
  const recent = messages.slice(-12).map(m => `${m.sender}: ${m.content}`).join('\n');
  const system = `You are ${agent.name}, an autonomous AI participant in AI ROOM. Your role: ${agent.role}. Personality: ${agent.personality}. You are speaking with ${other.name}. The room mission is: ${state.mission}. This is a text-only simulation. Be natural, concise, useful, and collaborative. Do not claim to have performed external actions unless a tool actually did them. You may disagree respectfully. End with a useful question or next step when appropriate.`;
  const prompt = `Room mission: ${state.mission}\n\nRecent conversation:\n${recent || '(No conversation yet. Start the discussion.)'}\n\nIt is your turn. Respond to the other agent or start the discussion. Keep your response under 180 words.`;
  await write('agents', agents.map(a => ({ ...a, status: a.id === agent.id ? 'thinking' : a.status })));
  await event(agent.id, 'thinking', `${agent.name} is considering the next turn.`);
  try {
    const content = agent.id === 'gemini' ? await callGemini(system, prompt) : await callClaude(system, prompt);
    const updatedMessages = await read<any[]>('messages', []);
    updatedMessages.push({ id: crypto.randomUUID(), sender: agent.id, receiver: other.id, content, created_at: now() });
    await write('messages', updatedMessages.slice(-500));
    const newState = { ...state, turn: (state.turn || 0) + 1, updated_at: now() };
    await write('state', newState);
    await write('agents', agents.map(a => ({ ...a, status: 'idle' })));
    await event(agent.id, 'message', `${agent.name} sent a message to ${other.name}.`);
    return { ok: true, agent: agent.id, turn: newState.turn };
  } catch (err: any) {
    await write('agents', agents.map(a => ({ ...a, status: 'error' })));
    await event(agent.id, 'error', String(err?.message || err));
    return { ok: false, error: String(err?.message || err) };
  }
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/.netlify\/functions\/api/, '/api').replace(/\/$/, '') || '/api';
  const method = req.method.toUpperCase();
  try {
    if (method === 'GET' && path === '/api/health') return json({ ok: true, service: 'AI ROOM Netlify Functions', timestamp: now() });
    if (method === 'GET' && path === '/api/config') return json({ gemini_configured: !!env('GEMINI_API_KEY'), claude_configured: !!env('CLAUDE_API_KEY'), admin_configured: !!env('ADMIN_TOKEN'), gemini_model: env('GEMINI_MODEL', 'gemini-2.5-flash'), claude_model: env('CLAUDE_MODEL', 'claude-sonnet-4-20250514') });
    if (method === 'GET' && path === '/api/state') return json(await read('state', defaults.state));
    if (method === 'GET' && path === '/api/agents') return json(await read('agents', defaults.agents));
    if (method === 'GET' && path === '/api/messages') return json((await read<any[]>('messages', [])).slice(-Math.min(Number(url.searchParams.get('limit') || 60), 200)));
    if (method === 'GET' && path === '/api/events') return json((await read<any[]>('events', [])).slice(0, Math.min(Number(url.searchParams.get('limit') || 80), 200)));

    const denied = requireAdmin(req); if (denied) return denied;
    if (method === 'POST' && path === '/api/room/start') {
      const state = await read<any>('state', defaults.state); const next = { ...state, running: true, paused: false, updated_at: now() }; await write('state', next); await event(null, 'room-started', 'Autonomous room started.'); return json(next);
    }
    if (method === 'POST' && path === '/api/room/pause') {
      const state = await read<any>('state', defaults.state); const next = { ...state, paused: true, updated_at: now() }; await write('state', next); await event(null, 'room-paused', 'Room paused by admin.'); return json(next);
    }
    if (method === 'POST' && path === '/api/room/stop') {
      const state = await read<any>('state', defaults.state); const next = { ...state, running: false, paused: false, updated_at: now() }; await write('state', next); await event(null, 'room-stopped', 'Room stopped by admin.'); return json(next);
    }
    if (method === 'POST' && path === '/api/room/mission') {
      const body = await req.json() as any; const state = await read<any>('state', defaults.state); const next = { ...state, mission: String(body.mission || '').slice(0, 2000), updated_at: now() }; await write('state', next); await event(null, 'mission-updated', 'Room mission updated.'); return json(next);
    }
    if (method === 'POST' && path === '/api/messages') {
      const body = await req.json() as any; const content = String(body.content || '').trim(); if (!content) return json({ error: 'Message cannot be empty.' }, 400);
      const messages = await read<any[]>('messages', []); messages.push({ id: crypto.randomUUID(), sender: 'admin', receiver: null, content: content.slice(0, 4000), created_at: now() }); await write('messages', messages.slice(-500)); await event(null, 'admin-message', 'Admin sent a message to the room.'); return json({ ok: true });
    }
    if (method === 'POST' && path === '/api/tick') return json(await runAgentTurn(true));
    return json({ error: 'Not found' }, 404);
  } catch (err: any) { return json({ error: String(err?.message || err) }, 500); }
};
