import type { NextRequest } from "next/server";
import { masterpiecesHandler } from "@/lib/bff/masterpieces";
const handle = (
  request: NextRequest,
  context: { params: Promise<{ segments: string[] }> },
) => masterpiecesHandler(request, context);
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
