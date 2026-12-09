import 'server-only';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import {mediaPreparationRoutes} from './media-preparation-contracts.generated';
const ajv=new Ajv({strict:true,coerceTypes:true});addFormats(ajv);
type RouteSchema={body?:object;querystring?:object;response:Record<string,object>};
const validators=new Map<object,ReturnType<Ajv['compile']>>();
function valid(schema:object|undefined,value:unknown){if(!schema)return false;let v=validators.get(schema);if(!v){v=ajv.compile(schema);validators.set(schema,v);}return v(value);}
function routeSchema(method:string,path:string[]):RouteSchema|undefined{const full='/v1/admin/media-preparation/'+path.join('/');return Object.values(mediaPreparationRoutes).find(r=>r.method===method&&new RegExp('^'+r.url.replace(/:[a-zA-Z]+/g,'[^/]+')+'$').test(full))?.schema as RouteSchema|undefined;}
import {NextResponse,type NextRequest} from 'next/server';
import {BffError,failure,privateHeaders,uuidPattern} from './client';
import {requiredSession} from './sync-runs';
import {mutationProof} from './csrf';
import {boundedBytes} from './presentation';
import {loadConfig,stringValue,numberValue} from '../config/env';
const families=['artwork','siteLogo','presentation','editorial','commerce'];
export function mediaPreparationOperation(method:string,path:string[]){
 if(path.some(p=>!p||p.length>64||!(/^[a-zA-Z0-9-]+$/.test(p))))return false;
 if(method==='GET'){
  if(path.length===1&&['capabilities','items'].includes(path[0]!))return true;
  if(path[0]==='items'&&path.length===3&&families.includes(path[1]!)&&uuidPattern.test(path[2]!))return true;
  if(path[0]==='backfills'&&path.length===2&&(path[1]==='latest'||uuidPattern.test(path[1]!)))return true;
  return path[0]==='backfills'&&path.length===3&&uuidPattern.test(path[1]!)&&path[2]==='items';
 }
 if(method==='POST')return (path.length===1&&path[0]==='backfills')||(path[0]==='items'&&path.length===4&&families.includes(path[1]!)&&uuidPattern.test(path[2]!)&&path[3]==='retry')||(path[0]==='backfills'&&path.length===3&&uuidPattern.test(path[1]!)&&['pause','resume'].includes(path[2]!));
 return false;
}
export async function mediaPreparationHandler(request:NextRequest,context:{params:Promise<{segments:string[]}>}){
 try{
  const path=(await context.params).segments,method=request.method;if(!mediaPreparationOperation(method,path))throw new BffError(404,'not_found');
  const schema=routeSchema(method,path);if(!schema)throw new BffError(404,'not_found');
  const proof=method==='GET'?{session:await requiredSession()}:mutationProof(request),config=loadConfig(),query=request.nextUrl.searchParams;
  const collection=path.length===1&&path[0]==='items'||path.length===3&&path[0]==='backfills'&&path[2]==='items';
  for(const key of query.keys())if(method!=='GET'||!collection||!['kind','state','limit','cursor'].includes(key)||query.getAll(key).length!==1||query.get(key)!.length>1024)throw new BffError(400,'validation_failed');
  if(schema.querystring?!valid(schema.querystring,Object.fromEntries(query)):query.size>0)throw new BffError(400,'validation_failed');
  const headers:Record<string,string>={Accept:'application/json','X-BFF-Key':stringValue(config,'BFF_SERVICE_KEY'),'X-Admin-Session':proof.session};let body:string|undefined;
  if(method==='POST'){const key=request.headers.get('idempotency-key');if(!key||!uuidPattern.test(key)||!('csrf' in proof)||!proof.csrf)throw new BffError(400,'validation_failed');if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new BffError(400,'validation_failed');body=(await boundedBytes(request.body,8192)).toString();try{if(!valid(schema.body,JSON.parse(body)))throw Error();}catch{throw new BffError(400,'validation_failed');}Object.assign(headers,{'Content-Type':'application/json','X-CSRF-Token':proof.csrf,'Idempotency-Key':key,Origin:stringValue(config,'ADMIN_ORIGIN')});}
  const response=await fetch(stringValue(config,'BACKEND_URL').replace(/\/$/,'')+'/v1/admin/media-preparation/'+path.join('/')+(query.size?'?'+query.toString():''),{method,headers,body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(numberValue(config,'REQUEST_TIMEOUT_MS'))});
  if(response.status===404&&path[0]==='capabilities')throw new BffError(404,'not_found');
  if(response.headers.get('content-type')?.split(';')[0]!=='application/json')throw new BffError(503,'dependency_unavailable');
  const data=JSON.parse((await boundedBytes(response.body,1_000_000)).toString());if(!valid(schema.response[String(response.status)],data))throw new BffError(503,'dependency_unavailable');
  if(!response.ok)throw new BffError(response.status,typeof data?.error?.code==='string'?data.error.code:'dependency_unavailable',undefined,/^\d{1,6}$/.test(response.headers.get('retry-after')??'')?response.headers.get('retry-after')!:undefined);
  return NextResponse.json(data,{status:response.status,headers:privateHeaders});
 }catch(error){return failure(error);}
}
