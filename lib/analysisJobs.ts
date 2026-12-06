import { redis } from '@/lib/redis';

/**
 * Background report jobs. The browser only starts a job and polls it; the server keeps
 * generating (and saves + emails the result) even if the page is hidden or the phone sleeps.
 */

export type JobStatus = 'running' | 'done' | 'failed' | 'paused';

export type JobArchive = {
  saved: boolean;
  emailed: boolean;
  emailError?: string;
  error?: string;
};

export type JobMeta = {
  id: string;
  uid: string;
  email: string;
  type: 'deep' | 'yearly' | 'yearly_qa';
  year?: number;
  question?: string;
  chartId?: string;
  status: JobStatus;
  round: number;
  runToken: string;
  origin: string;
  error?: string;
  archive?: JobArchive;
  createdAt: number;
  updatedAt: number;
};

export type JobOut = { text: string; resume?: unknown };

const TTL_SECONDS = 60 * 60 * 48;

const metaKey = (id: string) => `analysis:job:${id}`;
const inputKey = (id: string) => `analysis:job:${id}:input`;
const outKey = (id: string) => `analysis:job:${id}:out`;
const activeKey = (uid: string) => `analysis:active:${uid}`;

function parse<T>(raw: unknown): T | null {
  if (raw == null) return null;
  if (typeof raw === 'object') return raw as T;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function createJob(
  meta: Omit<JobMeta, 'createdAt' | 'updatedAt' | 'status' | 'round'>,
  input: unknown
): Promise<JobMeta> {
  if (!redis) throw new Error('Redis not configured');
  const now = Date.now();
  const job: JobMeta = { ...meta, status: 'running', round: 0, createdAt: now, updatedAt: now };
  await redis.set(metaKey(job.id), JSON.stringify(job), { ex: TTL_SECONDS });
  await redis.set(inputKey(job.id), JSON.stringify(input), { ex: TTL_SECONDS });
  await redis.set(outKey(job.id), JSON.stringify({ text: '' } satisfies JobOut), { ex: TTL_SECONDS });
  await redis.set(activeKey(job.uid), job.id, { ex: TTL_SECONDS });
  return job;
}

export async function getJob(id: string): Promise<JobMeta | null> {
  if (!redis || !id) return null;
  return parse<JobMeta>(await redis.get(metaKey(id)));
}

export async function updateJob(id: string, patch: Partial<JobMeta>): Promise<JobMeta | null> {
  if (!redis) return null;
  const current = await getJob(id);
  if (!current) return null;
  const next: JobMeta = { ...current, ...patch, updatedAt: Date.now() };
  await redis.set(metaKey(id), JSON.stringify(next), { ex: TTL_SECONDS });
  return next;
}

export async function getJobInput<T = Record<string, unknown>>(id: string): Promise<T | null> {
  if (!redis) return null;
  return parse<T>(await redis.get(inputKey(id)));
}

export async function getJobOut(id: string): Promise<JobOut> {
  if (!redis) return { text: '' };
  return parse<JobOut>(await redis.get(outKey(id))) || { text: '' };
}

export async function setJobOut(id: string, out: JobOut) {
  if (!redis) return;
  await redis.set(outKey(id), JSON.stringify(out), { ex: TTL_SECONDS });
}

export async function getActiveJob(uid: string): Promise<JobMeta | null> {
  if (!redis) return null;
  const id = (await redis.get(activeKey(uid))) as string | null;
  return id ? getJob(String(id)) : null;
}

export async function setActiveJob(uid: string, id: string) {
  if (!redis) return;
  await redis.set(activeKey(uid), id, { ex: TTL_SECONDS });
}

export async function clearActiveJob(uid: string, id: string) {
  if (!redis) return;
  const current = (await redis.get(activeKey(uid))) as string | null;
  if (current && String(current) === id) await redis.del(activeKey(uid));
}

/** Fields safe to send to the browser (never the run token or origin). */
export function publicJob(job: JobMeta, text: string) {
  return {
    id: job.id,
    type: job.type,
    year: job.year,
    question: job.question,
    chartId: job.chartId,
    status: job.status,
    round: job.round,
    error: job.error,
    archive: job.archive,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    text,
  };
}
