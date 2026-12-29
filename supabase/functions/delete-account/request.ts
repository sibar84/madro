// Hvad appen beder om: at slette brugerens konto, eller (for ejeren) husstanden.

export type DeleteRequest = { what: 'account' } | { what: 'household'; household_id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRequest(body: unknown): DeleteRequest | null {
  if (!body || typeof body !== 'object') return null;
  const { what, household_id } = body as Record<string, unknown>;
  if (what === 'account') return { what };
  if (what === 'household' && typeof household_id === 'string' && UUID.test(household_id)) {
    return { what, household_id };
  }
  return null;
}

// Lageret giver højst en side ad gangen, så stierne samles side for side.
export type ListPage = (folder: string, offset: number) => Promise<{ name: string }[]>;

export async function filesIn(folder: string, list: ListPage, pageSize = 100): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await list(folder, offset);
    paths.push(...page.map((file) => `${folder}/${file.name}`));
    if (page.length < pageSize) return paths;
  }
}
