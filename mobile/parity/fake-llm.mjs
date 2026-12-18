#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';

const port = Number(process.env.FAKE_LLM_PORT ?? 3199);
const logFile = process.env.FAKE_LLM_LOG;

function sse(res, chunks) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  for (const c of chunks) res.write(`data: ${JSON.stringify(c)}\n\n`);
  res.end('data: [DONE]\n\n');
}

const base = { id: 'chatcmpl-fake', object: 'chat.completion.chunk', created: 0, model: 'trek-fake' };
const delta = (d, finish = null) => ({ ...base, choices: [{ index: 0, delta: d, finish_reason: finish }] });

const PLAN = [
  [0, 'Fushimi Inari Taisha', 'Attraction', '08:00', '10:30', 34.9671, 135.7727, '68 Fukakusa Yabunouchicho, Fushimi Ward'],
  [0, 'Nishiki Market', 'Restaurant', '12:00', '13:15', 35.005, 135.7649, 'Nishikikoji-dori, Nakagyo Ward'],
  [0, 'Gion evening walk', 'Activity', '18:00', '20:00', 35.0037, 135.7788, 'Hanamikoji-dori, Higashiyama Ward'],
  [1, 'Arashiyama Bamboo Grove', 'Nature', '08:30', '10:00', 35.017, 135.6713, 'Sagaogurayama, Ukyo Ward'],
  [1, 'Kinkaku-ji', 'Attraction', '11:30', '12:45', 35.0394, 135.7292, '1 Kinkakujicho, Kita Ward'],
  [2, 'Kiyomizu-dera', 'Attraction', '09:00', '11:00', 34.9949, 135.785, '1-294 Kiyomizu, Higashiyama Ward'],
];

function tripCard(body) {
  const sys = body.messages.find((m) => m.role === 'system')?.content ?? '';
  const days = [...sys.matchAll(/^(\d+) \| (\d{4}-\d\d-\d\d) \|/gm)].map((m) => Number(m[1]));
  const cats = Object.fromEntries(
    [...sys.matchAll(/\{"id":(\d+),"name":"([^"]+)"/g)].map((m) => [m[2], Number(m[1])])
  );
  return { days, cats };
}

function reply(body) {
  const last = body.messages.at(-1);
  if (!body.stream) return { text: 'Kyoto first days', toolCalls: [] };
  if (last?.role === 'tool') {
    return {
      text: 'Your first three days are set. **Day 1** starts early at Fushimi Inari before the crowds, **Day 2** pairs Arashiyama with Kinkaku-ji, and **Day 3** opens with Kiyomizu-dera.',
      toolCalls: [],
    };
  }
  const { days, cats } = tripCard(body);
  if (days.length < 3) return { text: 'This trip needs at least three days for a plan.', toolCalls: [] };
  return {
    text: 'Here is a plan for your first three days, grouped by area so you walk less.',
    toolCalls: PLAN.map(([d, name, cat, start, end, lat, lng, address], i) => ({
      id: `call_plan_${i + 1}`,
      name: 'create_and_assign_place',
      args: { dayId: days[d], name, category_id: cats[cat], place_time: start, end_time: end, lat, lng, address },
    })),
  };
}

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      if (logFile) fs.appendFileSync(logFile, `${req.method} ${req.url}\n${raw}\n\n`);
      if (req.method === 'GET' && req.url.endsWith('/models')) {
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ object: 'list', data: [{ id: 'trek-fake', object: 'model' }] }));
      }
      if (req.method === 'POST' && req.url.endsWith('/chat/completions')) {
        const body = JSON.parse(raw || '{}');
        const { text, toolCalls } = reply(body);
        if (!body.stream) {
          res.writeHead(200, { 'content-type': 'application/json' });
          return res.end(JSON.stringify({ ...base, object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }));
        }
        const chunks = [delta({ role: 'assistant', content: '' })];
        if (text) chunks.push(delta({ content: text }));
        toolCalls.forEach((call, index) =>
          chunks.push(delta({ tool_calls: [{ index, id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } }] }))
        );
        chunks.push(delta({}, toolCalls.length ? 'tool_calls' : 'stop'));
        chunks.push({ ...base, choices: [], usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } });
        return sse(res, chunks);
      }
      res.writeHead(404).end();
    });
  })
  .listen(port, '127.0.0.1', () => console.log(`fake-llm READY http://127.0.0.1:${port}/v1`));
