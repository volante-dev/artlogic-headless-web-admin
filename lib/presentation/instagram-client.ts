import type {components} from './instagram-strip-types.generated';
import {presentationFetch,PresentationError} from '@/components/presentation/usePresentationDraft';
export type InstagramPlacement=components['schemas']['InstagramStripPlacement'];
export type InstagramSource=components['schemas']['AdminInstagramSource'];
export type InstagramCapabilities=components['schemas']['InstagramStripAdminCapabilities'];
export type InstagramPage=components['schemas']['InstagramStripAdminPage'];
export type InstagramSavedPage=components['schemas']['InstagramStripPageSaved'];
export type InstagramReview=components['schemas']['InstagramStripReview'];
export type InstagramValidation=components['schemas']['InstagramStripValidation'];
export type InstagramReleaseList=components['schemas']['InstagramStripReleaseList'];
let pending:Promise<InstagramCapabilities>|null=null;
export function instagramCapabilities(){if(pending)return pending;const request=presentationFetch<InstagramCapabilities>('/instagram/capabilities',{signal:AbortSignal.timeout(3000)}).then(r=>r.data).catch(error=>{if(error instanceof PresentationError&&error.status===404)return {schemaVersion:1 as const,available:false,writable:false,reason:'schema_unavailable' as const};throw error;});pending=request;void request.then(()=>{if(pending===request)pending=null;},()=>{if(pending===request)pending=null;});return request;}
