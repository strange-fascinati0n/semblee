type Source = Record<string, string | undefined>;

/** Returns why this environment must not run dev-only database work, or null when it may. */
export function checkDevDb(source: Source): string | null {
  if (source.VERCEL) return 'Refusing to run on Vercel.';
  const expected = source.DEV_DATABASE_ENDPOINT;
  if (!expected) return 'DEV_DATABASE_ENDPOINT is not set.';
  if (!source.DATABASE_URL) return 'DATABASE_URL is not set.';

  let host: string;
  try {
    host = new URL(source.DATABASE_URL).hostname;
  } catch {
    return 'DATABASE_URL is not a valid URL.';
  }
  const endpoint = host.split('.')[0]!.replace(/-pooler$/, '');
  return endpoint === expected ? null : 'DATABASE_URL is not the dev branch.';
}

export function assertDevDb(source: Source = process.env): void {
  const problem = checkDevDb(source);
  if (problem) throw new Error(problem);
}
