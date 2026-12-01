import type { NextRequest } from "next/server";
import { masterpiecesHandler } from "@/lib/bff/masterpieces";
export const GET = (request: NextRequest) => masterpiecesHandler(request);
export const POST = (request: NextRequest) => masterpiecesHandler(request);
