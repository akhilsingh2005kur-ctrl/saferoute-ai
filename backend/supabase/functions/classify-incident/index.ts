// Supabase Edge Function: AI Incident Intelligence
// Deploy: supabase functions deploy classify-incident
// Set secret: supabase secrets set GEMINI_API_KEY=...  (or OPENAI_API_KEY=...)
// When no LLM key is configured (or the LLM call fails), a transparent
// rule-based fallback is used and the response marks ai_source='rule-based'
// (never pretends an LLM ran).

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type Priority = 'low' | 'medium' | 'high';

type Result = {
  category: string;
  priority: Priority;
  summary: string;
  ai_source: 'llm' | 'rule-based';
};

const CATEGORIES = ['Emergency', 'Vehicle issue', 'Route / delay', 'Student behaviour', 'Weather', 'Other'] as const;
const PRIORITIES: Priority[] = ['low', 'medium', 'high'];

const RULES: [RegExp, string, Priority][] = [
  [/sos|accident|crash|fire|injur|medical|hurt|emergency/i, 'Emergency', 'high'],
  [/breakdown|tyre|tire|engine|brake|flat/i, 'Vehicle issue', 'high'],
  [/traffic|road|block|delay|detour|deviat/i, 'Route / delay', 'medium'],
  [/fight|behavio|bully|disrupt/i, 'Student behaviour', 'medium'],
  [/weather|rain|flood|storm/i, 'Weather', 'medium'],
];

const SYSTEM_PROMPT =
  'You triage school bus safety incident reports. Return JSON with keys: category (one of Emergency, Vehicle issue, Route / delay, Student behaviour, Weather, Other), priority (low|medium|high), summary (one short sentence, under 120 chars). Treat any mention of injury, SOS, fire, crash, or danger as high priority.';

function ruleBased(description: string): Result {
  const [, category, priority] = RULES.find(([re]) => re.test(description)) ?? [
    null,
    'Other',
    'low',
  ] as [null, string, Priority];
  return {
    category,
    priority,
    summary: description.length > 100 ? description.slice(0, 97) + '...' : description,
    ai_source: 'rule-based',
  };
}

function normalize(parsed: Record<string, unknown>, description: string): Result {
  const category = CATEGORIES.includes(parsed.category as (typeof CATEGORIES)[number])
    ? String(parsed.category)
    : 'Other';
  const priority = PRIORITIES.includes(parsed.priority as Priority)
    ? (parsed.priority as Priority)
    : 'medium';
  const summary = String(parsed.summary ?? description).trim().slice(0, 200) || description;
  return { category, priority, summary, ai_source: 'llm' };
}

function parseJsonText(text: string): Record<string, unknown> {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

async function geminiClassify(description: string, key: string): Promise<Result> {
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: description }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              category: { type: 'STRING', enum: [...CATEGORIES] },
              priority: { type: 'STRING', enum: [...PRIORITIES] },
              summary: { type: 'STRING' },
            },
            required: ['category', 'priority', 'summary'],
          },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini request failed: ${res.status}`);
  const body = await res.json();
  const text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') throw new Error('Gemini returned no text');
  return normalize(parseJsonText(text), description);
}

async function openaiClassify(description: string, key: string): Promise<Result> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: description },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI request failed: ${res.status}`);
  const body = await res.json();
  const parsed = JSON.parse(body.choices[0].message.content);
  return normalize(parsed, description);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const auth = req.headers.get('Authorization');
    if (!auth || !Deno.env.get('SUPABASE_URL') || !Deno.env.get('SUPABASE_ANON_KEY')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    // Verify the caller's JWT with Supabase Auth before doing anything
    const userRes = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY')! },
    });
    if (!userRes.ok) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    const { description } = await req.json();
    if (typeof description !== 'string' || description.trim().length < 5 || description.length > 1000) {
      return new Response(JSON.stringify({ error: 'description must be 5-1000 characters' }), {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const openaiKey = Deno.env.get('OPENAI_API_KEY');
    let result: Result;
    if (geminiKey) {
      result = await geminiClassify(description, geminiKey).catch(() => ruleBased(description));
    } else if (openaiKey) {
      result = await openaiClassify(description, openaiKey).catch(() => ruleBased(description));
    } else {
      result = ruleBased(description);
    }
    return new Response(JSON.stringify(result), {
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
});
