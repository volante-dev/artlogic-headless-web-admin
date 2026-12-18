import {NextResponse,type NextRequest} from "next/server";
import {backendRequest,BffError,failure,privateHeaders} from "@/lib/bff/client";
import {requiredSession} from "@/lib/bff/sync-runs";
import {mutationProof} from "@/lib/bff/csrf";
import {boundedBytes} from "@/lib/bff/presentation";

export async function GET(request:NextRequest){
 try{
  const query=request.nextUrl.searchParams;
  for(const key of query.keys())if(!["afterTypeId","expectedRevision"].includes(key)||query.getAll(key).length!==1)throw new BffError(400,"invalid_request");
  const result=await backendRequest("artworkTypeFiltersRead",{session:await requiredSession(),query});
  return NextResponse.json(result.body,{headers:privateHeaders});
 }catch(error){return failure(error);}
}

export async function PUT(request:NextRequest){
 try{
  const proof=mutationProof(request);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/json")throw new BffError(415,"unsupported_media_type");
  const bytes=await boundedBytes(request.body,1024);
  let body:unknown;
  try{body=JSON.parse(bytes.toString("utf8"));}catch{throw new BffError(400,"invalid_request");}
  const result=await backendRequest("artworkTypeFiltersUpdate",{...proof,body});
  return NextResponse.json(result.body,{headers:privateHeaders});
 }catch(error){return failure(error);}
}
