'use client';
import {useEffect,useEffectEvent,useRef,useState} from 'react';
import Link from 'next/link';
import {Alert,Box,Button,Chip,LinearProgress,MenuItem,Stack,Tab,Tabs,TextField,Typography} from '@mui/material';
import type {components} from '@/lib/bff/language-contract.generated';
import {LanguageTransition} from './LanguageTransition';
import {LanguageHistory} from './LanguageHistory';
import {TranslationWorkspace} from './TranslationWorkspace';
import {translationRequest,translationWorkspaceCommand,translationErrorMessage,TranslationRequestError,type TranslationWorkspaceData} from './useTranslationWorkspace';
type S=components['schemas'];type Source=S['Source'];
const families:Record<Source['family'],string>={interface:'Interface du site',legal_site:'Pages légales',presentation:'Présentation et pied de page',artwork:'Œuvres',team:'Équipe',editorial:'Publications, expositions et actualités',taxonomy:'Taxonomies et auteurs',form:'Formulaires',commerce_product:'Produits',delivery:'Livraison',commerce_legal:'Documents légaux de vente',link_in_bio:'Link in bio',notification:'Notifications'};
const scopes={public:'Contenus publics',scheduled:'Contenus programmés',draft:'Brouillons privés'} as const;
const pages:Record<string,string>={home:'Accueil',artworks:'Œuvres',artworkDetail:'Page œuvre',contact:'Contact',galerist:'Galeriste',footer:'Pied de page',team:'Équipe',interface:'Textes d’interface',notification:'Modèles de notification',feed:'Grille Link in bio'};
export function LanguageReadiness({siteId,language,referenceLocale,policyEtag,capabilities,initial,csrfCookie,initialScope,initialTargetId,focusFieldId}:{siteId:string;language:S['Language'];referenceLocale:string;policyEtag:string;capabilities:S['Capabilities'];initial:S['TargetPage'];csrfCookie:string;initialScope?:Source['scope'];initialTargetId?:string;focusFieldId?:string}){
 const [scope,setScope]=useState<Source['scope']>(initialScope??'public'),[family,setFamily]=useState<Source['family']|''>(''),[sources,setSources]=useState(initial),[cursor,setCursor]=useState<string|undefined>(),[prior,setPrior]=useState<(string|undefined)[]>([]),[loading,setLoading]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState(''),[workspace,setWorkspace]=useState<{body:TranslationWorkspaceData;etag:string}|null>(null),[check,setCheck]=useState<S['Check']|null>(null),[issuePage,setIssuePage]=useState<S['IssuePage']|null>(null),[severity,setSeverity]=useState<S['Issue']['severity']|'all'>('all');
 const [transitionAction,setTransitionAction]=useState<S['Operation']['action']|undefined>();
 const [startingCheck,setStartingCheck]=useState(false),[checkError,setCheckError]=useState(''),[checkUpdateNotice,setCheckUpdateNotice]=useState(''),[checkRefresh,setCheckRefresh]=useState(0);
 const checkHeading=useRef<HTMLHeadingElement>(null),focusCheck=useRef(false),checkId=check?.id,checkRunning=check?.state==='queued'||check?.state==='running';
 const first=useRef(true),busy=useRef(false),key=useRef<{stamp:string;key:string}|null>(null),canEdit=capabilities.enabled&&capabilities.canTranslate&&language.state!=='disabled';
 useEffect(()=>{if(first.current){first.current=false;return;}const abort=new AbortController(),query=new URLSearchParams({scope,limit:'50',...(family?{family}:{}),...(cursor?{cursor}:{})});setLoading(true);translationRequest<S['TargetPage']>('/'+language.id+'/targets?'+query,{signal:abort.signal}).then(result=>{setSources(result.body);setError('');},failure=>{if(!abort.signal.aborted)setError(translationErrorMessage(failure));}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[scope,family,cursor,language.id]);
 async function open({targetId}:Pick<Source,'targetId'>){
  if(busy.current)return;busy.current=true;setPending(true);setError('');setCheckError('');
  try{
   const stamp='open:'+targetId;if(key.current?.stamp!==stamp)key.current={stamp,key:crypto.randomUUID()};
   const result=await translationWorkspaceCommand('/'+language.id+'/workspaces',{method:'POST',body:{targetId},key:key.current.key,csrfCookie},{languageId:language.id,targetId});
   setWorkspace(result);key.current=null;
  }catch(failure){
   setError(translationErrorMessage(failure,'open'));
  }finally{busy.current=false;setPending(false);}
 }
 const openInitial=useEffectEvent((targetId:string)=>{if(canEdit)void open({targetId});});useEffect(()=>{if(initialTargetId)openInitial(initialTargetId);},[initialTargetId]);
 async function startCheck(workspaceIds?:string[]){
  if(busy.current)return;
  busy.current=true;setPending(true);setStartingCheck(true);setCheckError('');setCheckUpdateNotice('');setError('');
  try{
   const body={scope:language.state==='active'?'edition_update':'activation',...(workspaceIds?{workspaceIds}:{})},stamp='check:'+JSON.stringify(body)+':'+policyEtag;
   if(key.current?.stamp!==stamp)key.current={stamp,key:crypto.randomUUID()};
   const {body:started}=await translationRequest<S['Check']>('/'+language.id+'/checks',{method:'POST',body,etag:policyEtag,key:key.current.key,csrfCookie});
   setCheck(started);setIssuePage(null);setCheckRefresh(value=>value+1);
   if(workspaceIds){focusCheck.current=true;setWorkspace(null);setTransitionAction(undefined);}
   key.current=null;
   try{sessionStorage.setItem('language-check:'+language.id,started.id);}catch{/* The live report remains usable. */}
  }catch(failure){
   const policyChanged=failure instanceof TranslationRequestError&&failure.code==='revision_conflict';
   setCheckError(policyChanged?'La configuration des langues a changé. Rechargez la page pour lancer un nouveau contrôle.':translationErrorMessage(failure));
  }
  finally{busy.current=false;setPending(false);setStartingCheck(false);}
 }
 useEffect(()=>{
  if(focusCheck.current&&checkHeading.current){checkHeading.current.focus();focusCheck.current=false;}
 },[checkId,workspace]);
 useEffect(()=>{
  let id:string|null=null;try{id=sessionStorage.getItem('language-check:'+language.id);}catch{return;}
  if(!id)return;
  const abort=new AbortController();
  translationRequest<S['Check']>('/checks/'+id,{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(10000)])}).then(({body})=>{
   if(!abort.signal.aborted)setCheck(current=>current??body);
  },()=>{});
  return()=>abort.abort();
 },[language.id]);
 useEffect(()=>{
  if(!checkId||!checkRunning)return;
  const abort=new AbortController(),deadline=Date.now()+60000;
  let timer:ReturnType<typeof setTimeout>;
  async function refresh(){
   try{
    const {body}=await translationRequest<S['Check']>('/checks/'+checkId,{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(10000)])});
    if(abort.signal.aborted)return;
    setCheck(current=>current?.id===checkId?body:current);
    if(body.state==='queued'||body.state==='running'){
     if(Date.now()<deadline)timer=setTimeout(refresh,2500);
     else setCheckUpdateNotice('Le contrôle est toujours en cours. Cliquez sur « Actualiser le contrôle » pour relire son état.');
    }
   }catch{
    if(!abort.signal.aborted)setCheckUpdateNotice('L’état du contrôle est indisponible. Cliquez sur « Actualiser le contrôle » pour réessayer.');
   }
  }
  timer=setTimeout(refresh,1000);
  return()=>{clearTimeout(timer);abort.abort();};
 },[checkId,checkRunning,checkRefresh]);
 async function issues(cursor?:string){if(!check)return;setPending(true);setError('');try{const query=new URLSearchParams({limit:'50',...(severity==='all'?{}:{severity}),...(family?{family}:{}),...(cursor?{cursor}:{})});setIssuePage((await translationRequest<S['IssuePage']>('/checks/'+check.id+'/issues?'+query)).body);}catch(failure){setError(translationErrorMessage(failure));}finally{setPending(false);}}
 const currentTarget=workspace?sources.items.find(source=>source.ownerId===workspace.body.source.ownerId&&source.family===workspace.body.source.family&&source.namespace===workspace.body.source.namespace&&source.scope===workspace.body.source.scope&&source.targetId!==workspace.body.source.targetId):null;
 return <Stack spacing={4} sx={{maxWidth:1100}}><div><Link href="/languages">Toutes les langues</Link><Stack direction="row" spacing={1} sx={{alignItems:'center',mt:2,flexWrap:'wrap'}}><Typography component="h1" variant="h3">{language.label}</Typography><Chip label={language.state==='active'?'Active':language.state==='preparing'?'En préparation':'Désactivée'}/></Stack><Typography color="text.secondary">Préparez les textes sans changer les contenus publiés. La langue principale reste {referenceLocale.toUpperCase()}.</Typography></div>
 {error&&<Alert severity="error">{error}</Alert>}{language.restrictions.map(reason=><Alert key={reason.code} severity="warning">{reason.message}</Alert>)}
 {workspace?<TranslationWorkspace key={workspace.body.id} initial={workspace.body} etag={workspace.etag} csrfCookie={csrfCookie} locale={language.code} referenceLocale={referenceLocale} canEdit={canEdit} currentTargetId={currentTarget?.targetId} focusFieldId={focusFieldId} checkPending={startingCheck} checkError={checkError} onApplyApproved={language.state==='active'&&capabilities.canManage?id=>{void startCheck([id]);}:undefined} onClose={()=>{setCheckError('');setWorkspace(null);}}/>:<>
 <Stack component="section" spacing={2} aria-label="Sources de traduction"><Typography component="h2" variant="h4">Sources à traduire</Typography><Tabs value={scope} onChange={(_event,value:Source['scope'])=>{setScope(value);setCursor(undefined);setPrior([]);}} variant="scrollable" aria-label="Portée des contenus">{Object.entries(scopes).map(([value,label])=><Tab key={value} value={value} label={label}/>)}</Tabs><TextField select label="Famille de contenus" value={family} onChange={event=>{setFamily(event.target.value as typeof family);setCursor(undefined);setPrior([]);}}><MenuItem value="">Toutes les familles</MenuItem>{Object.entries(families).map(([value,label])=><MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>{loading&&<LinearProgress aria-label="Chargement des sources"/>}
 <Box component="ul" aria-busy={loading} sx={{listStyle:'none',p:0,m:0,opacity:loading?.6:1}}>{sources.items.map(source=><Box component="li" key={source.targetId} sx={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:2,flexWrap:'wrap',py:2,borderBottom:'1px solid',borderColor:'divider'}}><Box sx={{minWidth:0,flex:'1 1 240px'}}><Typography component="h3" variant="h6">{pages[source.ownerId]??families[source.family]}</Typography><Typography variant="body2" color="text.secondary" sx={{overflowWrap:'anywhere'}}>{families[source.family]} · {scopes[source.scope]}{pages[source.ownerId]?'':' · '+source.ownerId}</Typography></Box>{source.publicationMode==='external_legal'?<Button component={Link} href={source.correctionPath}>Ouvrir l’éditeur légal</Button>:<Button aria-label={'Traduire '+(pages[source.ownerId]??families[source.family])} disabled={!canEdit||pending||loading} onClick={()=>open(source)}>Traduire</Button>}</Box>)}</Box>{!loading&&!sources.items.length&&<Typography role="status">Aucune source dans ce périmètre. Les modules non activés ne créent aucun manque.</Typography>}
 <Stack direction="row" spacing={1}><Button disabled={!prior.length||loading} onClick={()=>{setCursor(prior.at(-1));setPrior(current=>current.slice(0,-1));}}>Page précédente</Button><Button disabled={!sources.nextCursor||loading} onClick={()=>{setPrior(current=>[...current,cursor]);setCursor(sources.nextCursor??undefined);}}>Page suivante</Button></Stack></Stack>
 <Stack component="section" spacing={2} aria-label="Bilan de préparation"><Typography component="h2" variant="h4" ref={checkHeading} tabIndex={-1} sx={{scrollMarginTop:2}}>Contrôler la préparation</Typography><Typography>Le contrôle général couvre les sources publiques et programmées.</Typography><Button variant="contained" disabled={!capabilities.enabled||!capabilities.canManage||pending||language.state==='disabled'||checkRunning} onClick={()=>startCheck()}>{startingCheck?'Lancement du contrôle…':'Lancer un nouveau contrôle'}</Button>
 {checkError&&<Alert severity="error">{checkError}</Alert>}
 {checkRunning&&<LinearProgress aria-label="Contrôle des traductions en cours"/>}
 {checkUpdateNotice&&<Alert severity="warning">{checkUpdateNotice}</Alert>}
 {check&&<><Typography role="status">{({queued:'Contrôle en attente de traitement',running:'Contrôle en cours',complete:'Contrôle terminé',obsolete:'Bilan obsolète, relancez le contrôle',failed:'Le contrôle a échoué'})[check.state]}{(check.scannedTargets>0||check.state==='complete')&&' · '+check.scannedTargets+(check.scannedTargets===1?' source analysée':' sources analysées')}</Typography>{checkRunning&&<Button onClick={()=>{setCheckUpdateNotice('');setCheckRefresh(value=>value+1);}} disabled={pending}>Actualiser le contrôle</Button>}{check.reasons.map(reason=><Alert severity="warning" key={reason.code}>{reason.message}</Alert>)}{(!checkRunning||check.scannedTargets>0)&&<Typography>{check.counts.complete} traductions complètes · {check.counts.missing} manques obligatoires · {check.counts.fallback} replis autorisés</Typography>}<Box component="ul" sx={{m:0,pl:3}}>{check.families.filter(row=>row.counts.expected||row.counts.fallback).map(row=><li key={row.family}>{families[row.family]} : {row.counts.missing} manque{row.counts.missing===1?'':'s'} obligatoire{row.counts.missing===1?'':'s'}, {row.counts.fallback} repli{row.counts.fallback===1?'':'s'}</li>)}</Box><Stack direction={{xs:'column',sm:'row'}} spacing={1}><TextField select label="Type de diagnostic" value={severity} onChange={event=>{setSeverity(event.target.value as typeof severity);setIssuePage(null);}}><MenuItem value="all">Tous les diagnostics</MenuItem><MenuItem value="blocking">Manques obligatoires</MenuItem><MenuItem value="fallback">Replis autorisés</MenuItem><MenuItem value="warning">Avertissements</MenuItem></TextField><Button onClick={()=>issues()} disabled={pending}>Voir les diagnostics</Button></Stack>{issuePage&&<><Typography>{issuePage.total} diagnostics dans ce filtre.</Typography><Box component="ul" sx={{m:0,pl:3}}>{issuePage.items.map(issue=><li key={issue.id}><Typography>{families[issue.family]} · {issue.fieldId} : {issue.reason}</Typography>{issue.correctionPath&&<Link href={issue.correctionPath}>{issue.family==='commerce_legal'?'Ouvrir l’éditeur légal':'Corriger cette traduction'}</Link>}</li>)}</Box>{issuePage.nextCursor&&<Button onClick={()=>issues(issuePage.nextCursor!)} disabled={pending}>Diagnostics suivants</Button>}</>}</>}
 </Stack>{language.state==='active'&&!language.isDefault&&<Button sx={{alignSelf:'flex-start'}} disabled={!capabilities.enabled||!capabilities.canManage||pending} onClick={()=>setTransitionAction(current=>current==='deactivate'?undefined:'deactivate')}>{transitionAction==='deactivate'?'Revenir aux traductions':'Désactiver cette langue'}</Button>}<LanguageTransition siteId={siteId} language={language} check={check} policyEtag={policyEtag} csrfCookie={csrfCookie} canManage={capabilities.enabled&&capabilities.canManage} action={transitionAction}/>{language.state==='disabled'&&<Alert severity="info">Les traductions sont conservées. Revenez à la liste des langues pour remettre cette langue en préparation. Un nouveau bilan sera nécessaire avant sa réactivation.</Alert>}</>}
 {capabilities.canManage&&<LanguageHistory/>}</Stack>;
}
