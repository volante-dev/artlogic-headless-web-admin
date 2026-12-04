"use client";
import {useState} from "react";
import {Alert,Box,Button,Checkbox,FormControlLabel,Stack,TextField,Typography} from "@mui/material";
import type {FooterConfiguration} from "./types";
type Location=NonNullable<FooterConfiguration["location"]>;
const empty=():Location=>({contractVersion:1,enabled:false,showMap:false,address:{street:"",complement:null,postalCode:null,city:"",region:null,country:""},precision:null,confirmedDestination:null});
const fields=[["street","Rue et numéro",200,true],["complement","Complément",200,false],["postalCode","Code postal",40,false],["city","Ville",120,true],["region","Région",120,false],["country","Pays",120,true]] as const;
export function FooterLocationEditor({value,writable,onChange,confirm,onConfirm,onPrecisionValidity}:{value:Location|null|undefined;writable:boolean;onChange:(location:Location|null)=>void;confirm:boolean;onConfirm:(value:boolean)=>void;onPrecisionValidity:(value:boolean)=>void}){
 const [lat,setLat]=useState(value?.precision?.latitude.toString()??""),[lon,setLon]=useState(value?.precision?.longitude.toString()??""),[precise,setPrecise]=useState(!!value?.precision);
 function updateLocation(next:Location|null,geography=false){onChange(next&&geography?{...next,confirmedDestination:null}:next);if(geography)onConfirm(false);}
 function coordinates(nextLat:string,nextLon:string){setLat(nextLat);setLon(nextLon);if(!value)return;const a=Number(nextLat),b=Number(nextLon),valid=!!nextLat.trim()&&!!nextLon.trim()&&Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;onPrecisionValidity(valid);updateLocation({...value,precision:valid?{latitude:a,longitude:b}:null},true);}
 const query=value?.precision?value.precision.latitude+","+value.precision.longitude:value?[value.address.street,value.address.complement,[value.address.postalCode,value.address.city].filter(Boolean).join(" "),value.address.region,value.address.country].filter(Boolean).join(", "):"";
 const link="https://www.google.com/maps/search/?"+new URLSearchParams({api:"1",query});
 const complete=!!value?.address.street.trim()&&!!value.address.city.trim()&&!!value.address.country.trim()&&(!precise||!!value.precision)&&link.length<=2048;
 return <Stack spacing={2} id="footer.location" tabIndex={-1}>
 <Typography variant="h3" component="h3">Localisation et plan</Typography>
 <Typography color="text.secondary">L’adresse structurée est partagée entre toutes les langues. Le texte riche ci-dessus reste indépendant : évitez de répéter l’adresse. Le mini-plan est facultatif.</Typography>
 {!writable&&<Alert severity="info">La modification de la localisation n’est pas disponible sur cette version du service.</Alert>}
 {!value?writable&&<Button variant="outlined" sx={{alignSelf:"start"}} onClick={()=>{setLat("");setLon("");setPrecise(false);onPrecisionValidity(true);updateLocation(empty(),true);}}>Ajouter une localisation</Button>:<>
 <FormControlLabel control={<Checkbox checked={value.enabled} disabled={!writable} onChange={e=>updateLocation({...value,enabled:e.target.checked})}/>} label="Afficher l’adresse cliquable"/>
 <FormControlLabel control={<Checkbox checked={value.showMap} disabled={!writable} onChange={e=>updateLocation({...value,showMap:e.target.checked})}/>} label="Afficher le mini-plan Google Maps"/>
 <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr"},gap:2}}>{fields.map(([field,label,max,required])=><TextField id={"footer.location.address."+field} key={field} label={label} required={required} disabled={!writable} value={value.address[field]??""} slotProps={{htmlInput:{maxLength:max}}} onChange={e=>updateLocation({...value,address:{...value.address,[field]:e.target.value||(!required?null:"")}},true)}/>)}</Box>
 {!value.address.postalCode&&<Typography color="text.secondary">Aucun code postal renseigné. Ce champ est facultatif.</Typography>}
 <FormControlLabel control={<Checkbox checked={precise} disabled={!writable} onChange={e=>{setPrecise(e.target.checked);onPrecisionValidity(!e.target.checked||!!value.precision);if(!e.target.checked){setLat("");setLon("");updateLocation({...value,precision:null},true);}else onConfirm(false);}}/>} label="Préciser le repère par coordonnées"/>
 {precise&&<Stack direction={{xs:"column",sm:"row"}} spacing={2}><TextField id="footer.location.precision" label="Latitude" type="number" disabled={!writable} value={lat} error={!!lat&&(!Number.isFinite(Number(lat))||Math.abs(Number(lat))>90)} onChange={e=>coordinates(e.target.value,lon)}/><TextField label="Longitude" type="number" disabled={!writable} value={lon} error={!!lon&&(!Number.isFinite(Number(lon))||Math.abs(Number(lon))>180)} onChange={e=>coordinates(lat,e.target.value)}/></Stack>}
 {link.length>2048&&<Alert severity="warning">L’adresse est trop longue pour le lien cartographique. Corrigez-la ou fournissez des coordonnées.</Alert>}
 <Stack direction="row" spacing={2} useFlexGap sx={{alignItems:"center",flexWrap:"wrap"}}><Button href={link} target="_blank" rel="noopener noreferrer" disabled={!complete} variant="outlined">Vérifier dans Google Maps</Button><Button id="footer.location.confirmedDestination" disabled={!writable||!complete} onClick={()=>onConfirm(!confirm)} variant={confirm?"contained":"outlined"}>{confirm?"Annuler la confirmation":"Confirmer le repère"}</Button></Stack>
 <Alert severity={confirm||value.confirmedDestination?"success":"info"}>{confirm?"Le repère sera confirmé lors du prochain enregistrement.":value.confirmedDestination?"Repère enregistré et confirmé.":"Vérifiez la destination puis confirmez-la avant de publier le module actif."}</Alert>
 <Button color="error" disabled={!writable} sx={{alignSelf:"start"}} onClick={()=>{onPrecisionValidity(true);updateLocation(null,true);}}>Supprimer la localisation</Button>
 </>}
 </Stack>;
}
