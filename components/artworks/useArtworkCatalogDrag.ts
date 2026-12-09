"use client";
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from "react";
import gsap from "gsap";
import type {CatalogItem,Destination} from "./useArtworkCatalogWorkspace";
import styles from "./ArtworkCatalogWorkspace.module.css";

type Rect={left:number;top:number;width:number;height:number;right:number;bottom:number};
type Target={id:string;rect:Rect};
const reducedMotion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const within=(x:number,y:number,r:Rect)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
const centerDistance=(x:number,y:number,r:Rect)=>Math.hypot((x-r.left-r.width/2)/Math.max(r.width,1),(y-r.top-r.height/2)/Math.max(r.height,1));
const rectDistance=(x:number,y:number,r:Rect)=>Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
const keyOf=(d:Destination|null)=>d?d.kind+("anchorArtworkId" in d?":"+d.anchorArtworkId:""):null;

export function useArtworkCatalogDrag(root:RefObject<HTMLDivElement|null>,onDrop:(art:CatalogItem,d:Destination)=>boolean|Promise<boolean>,disabled:boolean,onInteraction:(active:boolean)=>void){
 const [target,setTarget]=useState<string|null>(null),[dragging,setDragging]=useState(false),[draggedId,setDraggedId]=useState<string|null>(null),[previewOrder,setPreviewOrder]=useState<string[]|null>(null);
 const cleanup=useRef<(()=>void)|null>(null),returning=useRef<HTMLElement|null>(null),drop=useRef(onDrop),mounted=useRef(true),pending=useRef(false),interaction=useRef(onInteraction);
 const previous=useRef<Map<HTMLElement,DOMRect>|null>(null),animations=useRef(new Map<HTMLElement,Animation>()),layoutChanged=useRef<(()=>void)|null>(null);
 useEffect(()=>{drop.current=onDrop;interaction.current=onInteraction;},[onDrop,onInteraction]);
 function clearProxy(){if(returning.current){gsap.killTweensOf(returning.current);returning.current.remove();returning.current=null;}}
 function cards(){return Array.from(root.current?.querySelectorAll<HTMLElement>("[data-placement-id]")??[]);}
 function capture(){previous.current=reducedMotion()?null:new Map(cards().map(n=>[n,n.getBoundingClientRect()] as const).filter(([,r])=>r.bottom>=-100&&r.top<=window.innerHeight+100));}
 function preview(order:string[]|null){capture();setPreviewOrder(order);}
 // Read visual positions before a reorder; cancel old transforms only after React has
 // committed the new layout. Retarget from the current position, not the old slot.
 useLayoutEffect(()=>{
  const from=previous.current;previous.current=null;
  for(const animation of animations.current.values())animation.cancel();
  animations.current.clear();
  if(from&&!reducedMotion())for(const [node,first] of from){
   if(!node.isConnected||node.dataset.dragSource==="true")continue;
   const last=node.getBoundingClientRect(),dx=first.left-last.left,dy=first.top-last.top;
   if(Math.abs(dx)<1&&Math.abs(dy)<1)continue;
   const animation=node.animate([{transform:`translate3d(${dx}px,${dy}px,0)`},{transform:"translate3d(0,0,0)"}],{duration:210,easing:"cubic-bezier(.22,.8,.25,1)"});
   animations.current.set(node,animation);animation.onfinish=()=>{if(animations.current.get(node)===animation)animations.current.delete(node);};
  }
  layoutChanged.current?.();
 },[previewOrder]);
 useEffect(()=>{mounted.current=true;const activeAnimations=animations.current;return()=>{mounted.current=false;cleanup.current?.();clearProxy();for(const animation of activeAnimations.values())animation.cancel();activeAnimations.clear();};},[]);
 useEffect(()=>{if(disabled)cleanup.current?.();},[disabled]);

 function start(art:CatalogItem,e:PointerEvent<HTMLElement>){
  if(disabled||pending.current||e.button!==0||!e.isPrimary)return;
  cleanup.current?.();clearProxy();setDraggedId(null);window.dispatchEvent(new CustomEvent("artwork-catalog-interrupt"));
  const container=root.current,card=e.currentTarget.closest<HTMLElement>("[data-artwork-id]"),grid=container?.querySelector<HTMLElement>("[data-catalog-grid]");if(!container||!card||!grid)return;
  interaction.current(true);
  const original=card.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,offsetX=x0-original.left,offsetY=y0-original.top,pointerId=e.pointerId;
  const originalOrder=cards().map(n=>n.dataset.placementId!),order=[...originalOrder];
  let active=false,proxy:HTMLElement|null=null,destination:Destination|null=null,frame=0,x=x0,y=y0,lastKey:string|null=null,ended=false,dirty=true,remeasure=true,waitingForLayout=false,changedX=x0,changedY=y0;
  let setX:((n:number)=>void)|undefined,setY:((n:number)=>void)|undefined;
  let rectangles:Target[]=[],zones:{rect:DOMRect;destination:Destination}[]=[],bounds:DOMRect;
  const measure=()=>{
   bounds=grid.getBoundingClientRect();
   // The offsets describe the intended slots, independent of in-flight transforms.
   rectangles=cards().map(n=>{const left=bounds.left+n.offsetLeft,top=bounds.top+n.offsetTop,width=n.offsetWidth,height=n.offsetHeight;return {id:n.dataset.placementId!,rect:{left,top,width,height,right:left+width,bottom:top+height}};});
   zones=Array.from(container.querySelectorAll<HTMLElement>("[data-drop-kind]")).map(n=>({rect:n.getBoundingClientRect(),destination:{kind:n.dataset.dropKind as "start"|"end"}}));
   remeasure=false;
  };
  const announce=(next:Destination|null)=>{destination=next;const key=keyOf(next);if(key!==lastKey){lastKey=key;setTarget(key);}};
  const sameOrder=()=>order.every((id,index)=>id===originalOrder[index]);
  const moveTo=(index:number,next:Destination)=>{
   const from=order.indexOf(art.id);if(from===index){announce(next.kind==="end"||!sameOrder()?next:null);return;}
   order.splice(from,1);order.splice(index,0,art.id);
   changedX=x;changedY=y;waitingForLayout=true;preview([...order]);announce(sameOrder()?null:next);
  };
  const choose=()=>{
   if(waitingForLayout)return;
   if(remeasure)measure();
   const zone=zones.find(z=>within(x,y,z.rect));if(zone){if(art.effectivePublic)moveTo(zone.destination.kind==="start"?0:order.length-1,zone.destination);else announce(zone.destination);return;}
   if(!rectangles.length||rectDistance(x,y,bounds)>12){announce(null);return;}
   const closest=rectangles.reduce<Target|null>((best, candidate)=>!best||rectDistance(x,y,candidate.rect)<rectDistance(x,y,best.rect)||rectDistance(x,y,candidate.rect)===rectDistance(x,y,best.rect)&&centerDistance(x,y,candidate.rect)<centerDistance(x,y,best.rect)?candidate:best,null);
   if(!closest||rectDistance(x,y,closest.rect)>20){announce(null);return;}
   if(!art.effectivePublic){announce({kind:x<closest.rect.left+closest.rect.width/2?"before":"after",anchorArtworkId:closest.id});return;}
   if(closest.id===art.id){ // The gap remains stable while the pointer is over it.
    if(!sameOrder()&&!destination){const index=order.indexOf(art.id);announce(index===0?{kind:"before",anchorArtworkId:order[1]!}:{kind:"after",anchorArtworkId:order[index-1]!});}
    return;
   }
   if(Math.hypot(x-changedX,y-changedY)<9&&!sameOrder())return;
   const from=order.indexOf(art.id),index=order.indexOf(closest.id);if(from<0||index<0)return;
   moveTo(index,{kind:from<index?"after":"before",anchorArtworkId:closest.id});
  };
  layoutChanged.current=()=>{waitingForLayout=false;remeasure=true;};
  const tick=()=>{
   if(!active||ended)return;
   const edge=80,speed=y<edge?-Math.min(18,(edge-y)*.2):y>window.innerHeight-edge?Math.min(18,(y-window.innerHeight+edge)*.2):0;
   if(speed){const before=window.scrollY;window.scrollBy(0,speed);if(window.scrollY!==before){remeasure=true;dirty=true;changedY-=window.scrollY-before;}}
   if(dirty&&!waitingForLayout){dirty=false;choose();}
   setX?.(x-offsetX);setY?.(y-offsetY);
   frame=requestAnimationFrame(tick);
  };
  const move=(event:globalThis.PointerEvent)=>{
   if(event.pointerId!==pointerId)return;x=event.clientX;y=event.clientY;dirty=true;
   if(!active&&Math.hypot(x-x0,y-y0)<6)return;
   if(!active){
    active=true;setDragging(true);
    proxy=card.cloneNode(true) as HTMLElement;proxy.removeAttribute("id");proxy.removeAttribute("data-drag-source");proxy.querySelectorAll("[id]").forEach(n=>n.removeAttribute("id"));proxy.setAttribute("aria-hidden","true");proxy.inert=true;proxy.classList.add(styles.proxy);proxy.style.width=original.width+"px";proxy.style.height=original.height+"px";
    const originalImage=card.querySelector<HTMLElement>("."+styles.image),proxyImage=proxy.querySelector<HTMLElement>("."+styles.image);
    if(originalImage&&proxyImage){const imageRect=originalImage.getBoundingClientRect();proxyImage.style.width=imageRect.width+"px";proxyImage.style.height=imageRect.height+"px";proxyImage.style.aspectRatio="auto";proxyImage.style.flex="none";}
    document.body.appendChild(proxy);
    const sx=gsap.quickSetter(proxy,"x","px"),sy=gsap.quickSetter(proxy,"y","px");setX=n=>sx(n);setY=n=>sy(n);
    setX(x-offsetX);setY(y-offsetY);setDraggedId(art.id);tick();
   }
   event.preventDefault();
  };
  const scroll=()=>{if(active){remeasure=true;dirty=true;}};
  const finishProxy=(returnToCard:boolean)=>{
   const moving=proxy;proxy=null;if(!moving){setDraggedId(null);return;}
   returning.current=moving;
   const remove=()=>{moving.remove();if(returning.current===moving){returning.current=null;if(mounted.current)setDraggedId(null);}};
   if(!returnToCard||reducedMotion()){remove();return;}
   requestAnimationFrame(()=>{if(returning.current!==moving)return;const targetCard=Array.from(container.querySelectorAll<HTMLElement>("[data-artwork-id]")).find(n=>n.dataset.artworkId===art.id);
    if(!targetCard){remove();return;}const rect=targetCard.getBoundingClientRect();gsap.to(moving,{x:rect.left,y:rect.top,duration:.18,ease:"power3.out",onComplete:remove});});
  };
  const stop=(commit:Destination|null)=>{
   if(ended)return;ended=true;cancelAnimationFrame(frame);layoutChanged.current=null;
   window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",cancel);window.removeEventListener("keydown",key);window.removeEventListener("resize",cancel);window.removeEventListener("scroll",scroll,true);container.removeEventListener("lostpointercapture",cancel);
   if(container.hasPointerCapture(pointerId))container.releasePointerCapture(pointerId);
   cleanup.current=null;
   if(!mounted.current){proxy?.remove();interaction.current(false);return;}
   setTarget(null);setDragging(false);
   if(!commit){if(active&&art.effectivePublic)preview(null);finishProxy(active);interaction.current(false);return;}
   finishProxy(art.effectivePublic);
   if(art.effectivePublic){
    // The catalogue takes over the preview synchronously when a move is queued.
    // A later server response must never clear the preview of a newer gesture.
    drop.current(art,commit);preview(null);interaction.current(false);return;
   }
   pending.current=true;
   void Promise.resolve(drop.current(art,commit)).catch(()=>false).finally(()=>{pending.current=false;});
   interaction.current(false);
  };
  const cancel=()=>stop(null),key=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();cancel();}},up=(event:globalThis.PointerEvent)=>{
   if(event.pointerId!==pointerId)return;x=event.clientX;y=event.clientY;
   if(active){if(!waitingForLayout)choose();else if(bounds&&rectDistance(x,y,bounds)>12&&!zones.some(z=>within(x,y,z.rect)))announce(null);}
   stop(active?destination:null);
  };
  container.setPointerCapture(pointerId);window.addEventListener("pointermove",move,{passive:false});window.addEventListener("pointerup",up);window.addEventListener("pointercancel",cancel);window.addEventListener("keydown",key);window.addEventListener("resize",cancel);window.addEventListener("scroll",scroll,true);container.addEventListener("lostpointercapture",cancel);cleanup.current=cancel;
 }
 return {start,target,dragging,draggedId,previewOrder};
}
