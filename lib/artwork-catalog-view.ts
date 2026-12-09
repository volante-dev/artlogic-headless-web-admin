import type {components} from './bff/generated';

type Workspace=components['schemas']['ArtworkCatalogWorkspace'];

/** Withdrawn works are a separate read-only view. Available-only is the
 * default catalogue; its published set is the entire orderable public set. */
export function artworkCatalogViewQuery(input:URLSearchParams):URLSearchParams{
 const query=new URLSearchParams(input);
 if(!query.has('availability'))query.set('availability','available');
 if(query.get('availability')==='withdrawn')query.set('collection','reserve');
 return query;
}
export function artworkCatalogView(data:Workspace,query:string):Workspace{
 const params=new URLSearchParams(query);
 // The API marks every filtered query as non-orderable. The available-only
 // restriction removes no effectively published work, so it is safe to order
 // the complete catalogue, but never a searched or publication-filtered subset.
 if(params.get('availability')==='available'&&!params.get('q')&&!params.get('publication')&&!data.orderingAllowed)return {...data,orderingAllowed:true};
 return data;
}
export function withdrawnArtworkCount(data:Workspace,query:URLSearchParams):number|undefined{
 if(!data.reserve||query.get('q')||query.get('publication'))return undefined;
 if(query.get('availability')==='withdrawn')return data.reserve.total;
 if(query.get('availability')==='available')return Math.max(0,data.reserve.unfilteredTotal-data.reserve.total);
}
