/** True when a query failed on a unique constraint (Postgres code 23505). */
export const isUniqueViolation = (error: unknown): boolean => {
  // Drizzle wraps the driver error in `cause`
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === "23505") return true;
  }
  return false;
};
