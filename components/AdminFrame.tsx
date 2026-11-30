"use client";
import {createContext,useContext,useEffect,useState,type Dispatch,type SetStateAction} from 'react';
import {AdminShell,type AdminShellAccess} from './AdminShell';
const AccessContext=createContext<Dispatch<SetStateAction<AdminShellAccess|null>>|null>(null);

/** Navigation survives route fallbacks; page data and authorization never live here. */
export function AdminFrame({initial,children}:{initial:AdminShellAccess|null;children:React.ReactNode}){
 const [access,setAccess]=useState(initial);
 return <AccessContext value={setAccess}><AdminShell {...(access??{siteName:'',displayName:null,csrfCookie:''})} visible={access!==null}>{children}</AdminShell></AccessContext>;
}
/** Each authorized page refreshes navigation metadata; a refusal clears it. */
export function AdminFrameAccess({access}:{access:AdminShellAccess|null}){
 const setAccess=useContext(AccessContext);
 useEffect(()=>{setAccess?.(previous=>JSON.stringify(previous)===JSON.stringify(access)?previous:access);},[access,setAccess]);
 return null;
}
