/** PostgREST / Postgres "function does not exist": the analytics migration isn't applied yet. */
export function isMissingFunction(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code === "PGRST202" || e.code === "42883" || e.code === "PGRST205" || e.code === "42P01") return true;
  return /could not find the function|function .* does not exist|schema cache/i.test(e.message ?? "");
}
