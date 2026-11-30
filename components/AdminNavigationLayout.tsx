import {connection} from 'next/server';
import {sessionHandle} from '@/lib/bff/cookies';
import {readAdminChrome} from '@/lib/bff/admin-chrome';
import {AdminFrame} from './AdminFrame';
import type {AdminShellAccess} from './AdminShell';

export async function AdminNavigationLayout({children}:{children:React.ReactNode}){
 await connection();let access:AdminShellAccess|null=null;
 try{const session=await sessionHandle();if(session)access=(await readAdminChrome(session)).access;}catch{/* Each page renders its own precise session refusal. */}
 return <AdminFrame initial={access}>{children}</AdminFrame>;
}
