type ResultReader = { result(options?: { signal: AbortSignal }): Promise<{ status: string; data?: unknown }> };
type EveClient = { sessions: { create(input: object): Promise<{ delivery?: ResultReader; response?: ResultReader }> } };
export function loadEveClient(): Promise<new (input: object) => EveClient>;
