// Supabase Edge Function: AI Incident Intelligence
// Deploy: supabase functions deploy classify-incident
// Set secret: supabase secrets set OPENAI_API_KEY=...
// When OPENAI_API_KEY is absent, a transparent rule-based fallback is used and
// the response marks ai_source='rule-based' (never pretends an LLM ran).

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type Result = {
  category: string;
  priority: 'low' | 'medium' | 'high';
  summary: string;
  ai_source: 'llm' | 'rule-based';
};

const RULES: [RegExp, string, Result['priority']][] = [
  [/sos|accident|crash|fire|injur|medical|hurt|emergency/i, 'Emergency', 'high'],
  [/breakdown|tyre|tire|engine|brake|flat/i, 'Vehicle issue', 'high'],
  [/traffic|road|block|delay|detour|deviat/i, 'Route / delay', 'medium'],
  [/fight|behavio|bully|disrupt/i, 'Student behaviour', 'medium'],
  [/weather|rain|flood|storm/i, 'Weather', 'medium'],
];

function ruleBased(description: string): Result {
  const [, category, priority] = RULES.find(([re]) => re.test(description)) ?? [
    null,
    'Other',
    'low',
  ] as [null, string, Result['priority']];
  return {
    category,
    priority,
    summary: description.length > 100 ? description.slice(0, 97) + '...' : description,
    ai_source: 'rule-based',
  };
}

async function llmClassify(description: string, key: string): Promise<Result> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You triage school bus safety incident reports. Return JSON with keys: category (one of Emergency, Vehicle issue, Route / delay, Student behaviour, Weather, Other), priority (low|medium|high), summary (one short sentence, under 120 chars). Treat any mention of injury, SOS, fire, crash, or danger as high priority.',
        },
        { role: 'user', content: description },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM request failed: ${res.status}`);
  const body = await res.json();
  const parsed = JSON.parse(body.choices[0].message.content);
  return {
    category: String(parsed.category ?? 'Other'),
    priority: ['low', 'medium', 'high'].includes(parsed.priority) ? parsed.priority : 'medium',
    summary: String(parsed.summary ?? description).slice(0, 200),
    ai_source: 'llm',
  };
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
    const key = Deno.env.get('OPENAI_API_KEY');
    const result = key
      ? await llmClassify(description, key).catch(() => ruleBased(description))
      : ruleBased(description);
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
