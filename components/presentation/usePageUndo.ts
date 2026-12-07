"use client";
import {useState} from "react";
import type {Page} from "./types";
/** Structural snapshots live only in this mounted editor, including across successful saves. */
export function usePageUndo<T extends Page>(initial:T,publishedEpoch:number){
 const [state,setState]=useState(()=>({page:structuredClone(initial),history:[] as T[],future:[] as T[],epoch:publishedEpoch}));
 if(state.epoch!==publishedEpoch)setState({...state,history:[],future:[],epoch:publishedEpoch});
 function update(page:T,structural=false){setState(s=>({...s,page,history:structural?[...s.history,structuredClone(s.page)]:s.history,future:structural?[]:s.future}));}
 function undo(){setState(s=>s.history.length?{...s,page:structuredClone(s.history.at(-1)!),history:s.history.slice(0,-1),future:[...s.future,structuredClone(s.page)]}:s);}
 function redo(){setState(s=>s.future.length?{...s,page:structuredClone(s.future.at(-1)!),future:s.future.slice(0,-1),history:[...s.history,structuredClone(s.page)]}:s);}
 return {page:state.page,canUndo:state.history.length>0,canRedo:state.future.length>0,update,undo,redo};
}
