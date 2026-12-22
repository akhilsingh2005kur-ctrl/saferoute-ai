import type { Priority } from '../types';
import { supabase } from './supabase';

export type Classification = {
  category: string;
  priority: Priority;
  summary: string;
  ai_source: 'rule-based' | 'llm';
};

const RULES: [RegExp, string, Priority][] = [
  [/sos|accident|crash|fire|injur|medical|hurt|emergency/i, 'Emergency', 'high'],
  [/breakdown|tyre|tire|engine|brake|flat/i, 'Vehicle issue', 'high'],
  [/traffic|road|block|delay|detour|deviat/i, 'Route / delay', 'medium'],
  [/fight|behavio|bully|disrupt/i, 'Student behaviour', 'medium'],
  [/weather|rain|flood|storm/i, 'Weather', 'medium'],
];

export function classifyLocally(description: string): Classification {
  const match = RULES.find(([re]) => re.test(description));
  const category = match?.[1] ?? 'Other';
  const priority = match?.[2] ?? 'low';
  return {
    category,
    priority,
    summary: description.length > 110 ? description.slice(0, 107) + '...' : description,
    ai_source: 'rule-based',
  };
}

/** Calls the Supabase Edge Function when configured; falls back transparently to rules. */
export async function classifyIncident(description: string): Promise<Classification> {
  if (!supabase) return classifyLocally(description);
  try {
    const { data, error } = await supabase.functions.invoke('classify-incident', {
      body: { description },
    });
    if (error || !data?.category) return classifyLocally(description);
    return data as Classification;
  } catch {
    return classifyLocally(description);
  }
}
