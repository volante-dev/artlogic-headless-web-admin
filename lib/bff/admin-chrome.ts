import 'server-only';
import {cache} from 'react';
import {backendJson} from './client';
import {loadConfig,stringValue} from '../config/env';
import {cookieSettings} from './cookies';
import {inventoryCapabilities} from '@/components/inventory/InventoryServer';
import type {components} from './generated';
import type {AdminShellAccess} from '@/components/AdminShell';

/** Deduplicate only within this server render. Every navigation still authorizes again. */
export const readAdminChrome=cache(async(session:string)=>{
 const admin=await backendJson<components['schemas']['AdminSession']>('session',{session});
 if(admin.bindingConfirmation)return {admin,access:null,authorizationKey:'binding'};
 const config=loadConfig(),standalone=config.CATALOG_SOURCE==='standalone',inventory=standalone?await inventoryCapabilities():undefined,inventoryAccess=inventory&&typeof inventory!=='number'?inventory:undefined;
 const access:AdminShellAccess={siteName:stringValue(config,'SITE_NAME'),displayName:admin.displayName,csrfCookie:cookieSettings().names.csrf,
  linkInBioEnabled:config.LINK_IN_BIO_ENABLED==='true',connectorsEnabled:config.MCP_ENABLED==='true',formsEnabled:config.FORMS_ENABLED==='true',editorialEnabled:config.EDITORIAL_ENABLED==='true',
  inventoryEnabled:standalone,inventoryDocuments:Boolean(inventoryAccess?.role==='administrator'&&inventoryAccess.commands.includes('inventory_prepare_document')),
  inventoryCommercial:Boolean(inventoryAccess?.role==='administrator'&&inventoryAccess.commands.includes('inventory_record_sale')),
  inventoryFinance:Boolean(inventoryAccess?.role==='administrator'&&inventoryAccess.commands.includes('inventory_create_tax_treatment')),
  inventoryManagement:Boolean(inventoryAccess?.commands.includes('inventory_set_assignment'))};
 return {admin,access,authorizationKey:JSON.stringify(inventoryAccess?[inventoryAccess.role,inventoryAccess.commands,inventoryAccess.dependencies]:[inventory])};
});
