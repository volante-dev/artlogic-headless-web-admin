export class MasterpiecesError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: { field: string; reason: string }[] = [],
  ) {
    super(code);
  }
}
export async function masterpiecesRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    tag?: string;
    csrfCookie?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.tag) headers["If-Match"] = options.tag;
  if (options.csrfCookie)
    headers["X-CSRF-Token"] =
      document.cookie
        .split(";")
        .map((v) => v.trim())
        .find((v) => v.startsWith(options.csrfCookie + "="))
        ?.slice(options.csrfCookie.length + 1) ?? "";
  const response = await fetch("/api/masterpieces" + (path ? "/" + path : ""), {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
    signal: options.signal,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new MasterpiecesError(503, "dependency_unavailable");
  }
  if (!response.ok)
    throw new MasterpiecesError(
      response.status,
      data.error?.code ?? "dependency_unavailable",
      data.error?.details ?? [],
    );
  return data as T;
}
export function masterpieceErrorMessage(error: unknown) {
  if (!(error instanceof MasterpiecesError))
    return "L’opération n’a pas pu être confirmée. Votre saisie est conservée.";
  const heading =
    error.code === "revision_conflict"
      ? "La fiche a été modifiée ailleurs. Relisez la version enregistrée avant de réessayer."
      : error.status >= 500
        ? "Le service est momentanément indisponible. Votre saisie est conservée. Réessayez dans quelques instants."
        : error.status === 401
          ? "Votre session a expiré. Reconnectez-vous pour poursuivre."
          : error.status === 403
            ? "Vous n’avez pas les droits nécessaires pour cette opération."
            : error.code === "source_not_ready"
              ? "La source n’est plus disponible. La fiche patrimoniale est conservée."
              : error.status === 404 || error.code === "module_unavailable"
                ? "Le module Masterpieces n’est pas encore disponible sur cette API."
                : "Vérifiez les champs. Votre saisie est conservée.";
  return (
    heading +
    (error.details.length
      ? "\n" + error.details.map((d) => d.field + " : " + d.reason).join("\n")
      : "")
  );
}
