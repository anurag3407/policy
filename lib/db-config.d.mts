export function resolveDatabaseUrl(): string;
export function pgConnectionConfig(connectionString: string): {
  connectionString: string;
  ssl?: { rejectUnauthorized: boolean };
};
