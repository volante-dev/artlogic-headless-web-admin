import {Fragment} from "react";
import {readAdminChrome} from "@/lib/bff/admin-chrome";
import {AdminFrameAccess} from "./AdminFrame";
import {BindingConfirmation} from "./BindingConfirmation";
import {connection} from "next/server";
import Link from "next/link";
import {BffError} from "@/lib/bff/client";
import {sessionHandle,cookieSettings} from "@/lib/bff/cookies";
import {loadConfig,stringValue} from "@/lib/config/env";
import {SessionNotice} from "./SessionNotice";
export async function AuthorizedPage({render,loginNext}:{loginNext?:string;render:(context:{csrfCookie:string})=>Promise<React.ReactNode>}){
  await connection();const session=await sessionHandle(),csrfCookie=cookieSettings().names.csrf;
  if(!session)return <SessionNotice loginNext={loginNext} status={401} csrfCookie={csrfCookie}/>;
  let chrome:Awaited<ReturnType<typeof readAdminChrome>>,content:React.ReactNode;
  try{
    chrome=await readAdminChrome(session);
  }catch(error){const status=error instanceof BffError?error.status:503;
    return <SessionNotice loginNext={loginNext} status={status} csrfCookie={csrfCookie} hasSession/>;
  }
  if(chrome.admin.bindingConfirmation)return <><AdminFrameAccess access={null}/><BindingConfirmation siteName={stringValue(loadConfig(),"SITE_NAME")} version={chrome.admin.bindingConfirmation.version} csrfCookie={csrfCookie}/></>;

  try{content=await render({csrfCookie});}catch(error){const status=error instanceof BffError?error.status:503;
    if(status===401||status===403)return <SessionNotice loginNext={loginNext} status={status} csrfCookie={csrfCookie} hasSession/>;
    content=<section><h1>{status===404?"Ressource introuvable":status===400?"Recherche invalide":"Contenu momentanément indisponible"}</h1><p role="alert">{status===404?"Cette ressource ne figure pas dans votre catalogue.":status===400?"Recommencez la recherche avec de nouveaux critères.":"Rechargez la page pour réessayer."}</p><Link prefetch={false} href="/">Revenir à l’accueil</Link></section>;
  }
  return <><AdminFrameAccess access={chrome.access}/><Fragment key={chrome.authorizationKey}>{content}</Fragment></>;
}
