import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { BffError, failure, privateHeaders, uuidPattern } from "./client";
import { requiredSession } from "./sync-runs";
import { mutationProof, requireEmptyBody } from "./csrf";
import { boundedBytes } from "./presentation";
import { adminLanguageBusinessHeaders } from "./language-business-headers";
import { loadConfig, stringValue, numberValue } from "../config/env";
export function masterpiecesOperation(method: string, p: readonly string[]) {
  if (!p.length) return ["GET", "POST"].includes(method);
  if (p.length === 1) {
    if (p[0] === "order") return method === "POST";
    if (p[0] === "capabilities") return method === "GET";
    if (p[0] === "configuration") return method === "PUT";
    return uuidPattern.test(p[0]!) && ["GET", "PUT", "DELETE"].includes(method);
  }
  return (
    p.length === 2 &&
    (p[0] === "media"
      ? method === "GET" && uuidPattern.test(p[1]!)
      : p[0] === "configuration"
        ? p[1] === "publish" && method === "POST"
        : uuidPattern.test(p[0]!) &&
          (method === "GET"
            ? ["comparison", "preview"].includes(p[1]!)
            : method === "POST" &&
              ["publish", "unpublish", "source", "resync", "media"].includes(
                p[1]!,
              )))
  );
}
export async function masterpiecesHandler(
  request: NextRequest,
  context?: { params: Promise<{ segments?: string[] }> },
) {
  try {
    const path = context ? ((await context.params).segments ?? []) : [],
      method = request.method;
    if (!masterpiecesOperation(method, path))
      throw new BffError(404, "not_found");
    const proof =
        method === "GET"
          ? { session: await requiredSession() }
          : mutationProof(request),
      query = request.nextUrl.searchParams;
    if (
      query.size &&
      (path[1] !== "preview" ||
        query.size !== 1 ||
        query.getAll("locale").length !== 1 ||
        !query.get("locale") ||
        query.get("locale")!.length > 35)
    )
      throw new BffError(400, "validation_failed");
    let body: unknown;
    if (method !== "GET") {
      const empty =
        ["publish", "unpublish"].includes(path[1] ?? "") &&
        path[0] !== "configuration";
      if (empty) await requireEmptyBody(request);
      else {
        if (
          request.headers.get("content-type")?.split(";")[0] !==
          "application/json"
        )
          throw new BffError(400, "validation_failed");
        try {
          body = JSON.parse(
            (await boundedBytes(request.body, 1048576)).toString(),
          );
        } catch {
          throw new BffError(400, "validation_failed");
        }
      }
    }
    const config = loadConfig(),
      apiPath =
        "/v1/admin/masterpieces" + (path.length ? "/" + path.join("/") : ""),
      headers: Record<string, string> = {
        Accept: "application/json",
        "X-BFF-Key": stringValue(config, "BFF_SERVICE_KEY"),
        "X-Admin-Session": proof.session,
        ...(await adminLanguageBusinessHeaders(apiPath, proof.session)),
      };
    if (method !== "GET") {
      headers["X-CSRF-Token"] = "csrf" in proof ? proof.csrf : "";
      headers.Origin = stringValue(config, "ADMIN_ORIGIN");
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (path.length && path[0] !== "order") {
        const tag = request.headers.get("if-match");
        if (
          !tag ||
          !/^"masterpieces:(?:configuration|[a-f0-9-]{36}):[0-9]+"$/i.test(tag)
        )
          throw new BffError(
            tag ? 412 : 428,
            tag ? "revision_conflict" : "precondition_required",
          );
        headers["If-Match"] = tag;
      }
    }
    let response: Response;
    try {
      response = await fetch(
        stringValue(config, "BACKEND_URL").replace(/\/$/, "") +
          apiPath +
          (query.size ? "?" + query : ""),
        {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(
            numberValue(config, "REQUEST_TIMEOUT_MS"),
          ),
        },
      );
    } catch {
      throw new BffError(503, "dependency_unavailable");
    }
    let data: unknown;
    try {
      if (!response.headers.get("content-type")?.startsWith("application/json"))
        throw Error();
      data = JSON.parse(
        (await boundedBytes(response.body, 8_000_000)).toString(),
      );
    } catch {
      throw new BffError(503, "dependency_unavailable");
    }
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new BffError(503, "dependency_unavailable");
    if (!response.ok) {
      const e = (
          data as {
            error?: { code?: unknown; requestId?: unknown; details?: unknown };
          }
        ).error,
        code =
          typeof e?.code === "string" && /^[a-z_]{1,80}$/.test(e.code)
            ? e.code
            : "dependency_unavailable",
        details = Array.isArray(e?.details)
          ? e.details
              .slice(0, 100)
              .filter(
                (d) =>
                  d &&
                  typeof d.field === "string" &&
                  typeof d.reason === "string",
              )
              .map((d) => ({
                field: d.field.slice(0, 200),
                reason: d.reason.slice(0, 100),
              }))
          : undefined;
      throw new BffError(
        [400, 401, 403, 404, 409, 412, 422, 428, 429, 503].includes(
          response.status,
        )
          ? response.status
          : 503,
        code,
        typeof e?.requestId === "string" && uuidPattern.test(e.requestId)
          ? e.requestId
          : undefined,
        undefined,
        undefined,
        details,
      );
    }
    return NextResponse.json(data, { headers: privateHeaders });
  } catch (error) {
    return failure(error);
  }
}
