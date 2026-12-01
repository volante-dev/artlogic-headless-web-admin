import {Ajv2020} from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {navigationModuleSchemas} from './modules.generated';
const ajv=new Ajv2020({strict:true,coerceTypes:false,removeAdditional:false});addFormats.default(ajv);
const configuration=ajv.compile(navigationModuleSchemas.NavigationModulesConfiguration),context=ajv.compile(navigationModuleSchemas.NavigationModulesContext);
export function validNavigationModules(value:unknown,isContext=false){
 if(!(isContext?context:configuration)(value))return false;
 const rows=isContext?(value as {pages:{pageKey:string}[]}).pages:(value as {items:{pageKey:string}[]}).items;
 return new Set(rows.map(r=>r.pageKey)).size===8;
}
