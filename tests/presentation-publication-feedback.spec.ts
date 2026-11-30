import {test,expect} from "@playwright/test";
import {presentationError} from "../lib/bff/presentation-errors";
import {describePresentationDiagnostic} from "../components/presentation/publication-diagnostics";
import type {DraftPage} from "../components/presentation/types";
const id="e45c185e-9b2a-4eed-a249-48750eae2d7c";
test("preserves translation refusals without disclosing arbitrary upstream fields",()=>{
 const result=presentationError("publish",422,{error:{code:"validation_failed",message:"private",details:[{field:"en.galerist.name",reason:"required"},{field:"en.section:"+id+":linkLabel",reason:"required"},{field:"secrets.token",reason:"required"}]}},null);
 expect(result).toEqual({status:422,code:"validation_failed",details:[{field:"en.galerist.name",reason:"required"},{field:"en.section:"+id+":linkLabel",reason:"required"}]});
 expect(presentationError("pageRead",422,{error:{code:"validation_failed"}},null)).toEqual({status:503,code:"dependency_unavailable"});
 expect(presentationError("publish",503,{error:{code:"dependency_unavailable"}},null).status).toBe(503);
 expect(presentationError("publish",409,{error:{code:"presentation_not_publishable",details:[{field:"pages.home."+id+".linkLabel.en",reason:"required"},{field:"pages.galerist.settings.name.en",reason:"required"}]}},null).details).toHaveLength(2);
});
test("identifies the page, English field and section with an actionable correction link",()=>{
 const options={locales:[{code:"fr",label:"Français"},{code:"en",label:"Anglais"}],defaultLocale:"fr",pages:{home:{page:{pageKey:"home",sections:[{id,type:"heroMedia"}]}} as DraftPage,galerist:{page:{pageKey:"galerist",sections:[],settings:{name:{fr:"Lucas Ratton"}}}} as unknown as DraftPage}};
 const result=describePresentationDiagnostic({field:"pages.home."+id+".linkLabel.en",reason:"required",severity:"error"},options);
 expect(result).toEqual({label:"Accueil · Anglais · Section 1 : Hero vidéo · Libellé du lien",href:"/presentation/pages/home?locale=en&section="+id,message:"Traduction obligatoire à compléter."});
 expect(result.label).not.toContain(id);
 const old=describePresentationDiagnostic({field:"en.galerist.name",reason:"required",severity:"error"},options);
 expect(old.label).toContain("Lucas Ratton");expect(old.label).toContain("Nom de la page");expect(old.href).toBe("/presentation/pages/galerist?locale=en");
 const french=describePresentationDiagnostic({field:"pages.home."+id+".heading.fr",reason:"required",severity:"error"},options);expect(french.message).toBe("Champ obligatoire à compléter.");
});
