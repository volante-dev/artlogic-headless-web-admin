import {Ajv2020} from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {instagramStripSchemas} from '../presentation/instagram-strip-schemas.generated';
const ajv=new Ajv2020({strict:true,coerceTypes:false,removeAdditional:false});(addFormats as unknown as (a:Ajv2020)=>void)(ajv);ajv.addKeyword({keyword:'example',valid:true});
const validators={instagramCapabilities:ajv.compile(instagramStripSchemas.InstagramStripAdminCapabilities),instagramPageRead:ajv.compile(instagramStripSchemas.InstagramStripAdminPage),instagramPageSave:ajv.compile(instagramStripSchemas.InstagramStripPageSaved),validation:ajv.compile(instagramStripSchemas.InstagramStripValidation),publications:ajv.compile(instagramStripSchemas.InstagramStripReleaseList)};
export function validInstagramResponse(operation:string,data:unknown){return validators[operation as keyof typeof validators]?.(data)??true;}
