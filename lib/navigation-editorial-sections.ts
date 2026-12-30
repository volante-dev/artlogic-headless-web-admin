export const editorialSections=[
 {key:"news",label:"Actualités"},
 {key:"exhibitions",label:"Expositions"},
 {key:"publications",label:"Publications"},
] as const;
export type EditorialSection=(typeof editorialSections)[number]["key"];
export type EditorialSectionSettings=Record<EditorialSection,boolean>;
export type EditorialSectionPatch=Partial<EditorialSectionSettings>;
export const editorialSectionsHeader="x-editorial-sections-enabled";

export function parseEditorialSectionsHeader(value:string):EditorialSectionPatch{
 if(value.length>512)throw new Error("invalid_navigation");
 const parsed:unknown=JSON.parse(value);
 if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("invalid_navigation");
 const entries=Object.entries(parsed);
 if(!entries.length||entries.some(([key,enabled])=>!editorialSections.some(section=>section.key===key)||typeof enabled!=="boolean"))throw new Error("invalid_navigation");
 return Object.fromEntries(entries);
}

export function readEditorialSectionsHeader(value:string):EditorialSectionSettings{
 const settings=parseEditorialSectionsHeader(value);
 if(editorialSections.some(({key})=>settings[key]===undefined))throw new Error("invalid_navigation");
 return settings as EditorialSectionSettings;
}

export function changedEditorialSections(saved?:EditorialSectionSettings,draft?:EditorialSectionSettings):EditorialSectionPatch|undefined{
 if(!saved||!draft)return;
 const changed=editorialSections.filter(({key})=>saved[key]!==draft[key]);
 return changed.length?Object.fromEntries(changed.map(({key})=>[key,draft[key]])):undefined;
}
