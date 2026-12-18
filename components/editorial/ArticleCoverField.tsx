"use client";
import Image from 'next/image';
import {Box,Button,Slider,Stack,TextField,Typography} from '@mui/material';
import {AssetPicker} from '../presentation/AssetPicker';
import type {ArticleDocument} from '@/lib/editorial/client';

type Cover=ArticleDocument['cover'];
const center={x:.5,y:.5};
const axes=[{key:'x',label:'Position horizontale'},{key:'y',label:'Position verticale'}] as const;

export function ArticleCoverField({value,locales,activeLocales,csrfCookie,focusWritable,onChange}:{value:Cover;locales:{code:string;label:string}[];activeLocales:string[];csrfCookie:string;focusWritable?:boolean;onChange(value:Cover):void}){
 const image=value?'/api/presentation/assets/'+value.assetId+'/content':null;
 const point=value?.focalPoint??center;
 return <Stack spacing={2}>
  <AssetPicker kind="image" label="Couverture de l’article" value={value?.assetId} csrfCookie={csrfCookie} onChange={asset=>onChange(asset?{
   assetId:asset.id,
   alt:{...Object.fromEntries(locales.map(locale=>[locale.code,''])),...value?.alt},
   ...(focusWritable?{focalPoint:value?.assetId===asset.id?value?.focalPoint??null:null}:{}),
  }:null)}/>
  {value&&image&&<>
   {focusWritable?<Stack component="fieldset" aria-label="Cadrage de la couverture" spacing={1.5} sx={{m:0,p:0,border:0,minWidth:0}}>
    <Typography component="legend" variant="subtitle1">Cadrage de la couverture</Typography>
    <Box sx={{display:'grid',gridTemplateColumns:'minmax(0, 3fr) minmax(0, 1fr)',gap:1.5,alignItems:'start'}}>
     {[{label:'Carte horizontale',ratio:'16 / 10'},{label:'Format vertical',ratio:'4 / 5'}].map(({label,ratio})=><Box key={label} component="figure" sx={{m:0}}>
      <Box sx={{position:'relative',overflow:'hidden',aspectRatio:ratio,bgcolor:'action.hover'}}>
       <Image unoptimized fill sizes="320px" src={image} alt="" style={{objectFit:'cover',objectPosition:point.x*100+'% '+point.y*100+'%'}}/>
      </Box>
      <Typography component="figcaption" variant="caption" color="text.secondary">{label}</Typography>
     </Box>)}
    </Box>
    {axes.map(({key,label})=><Box key={key}>
     <Typography variant="body2">{label}</Typography>
     <Slider aria-label={label} value={Math.round(point[key]*100)} valueLabelDisplay="auto" getAriaValueText={value=>value+' %'} min={0} max={100} onChange={(_event,position)=>{
      if(typeof position==='number')onChange({...value,focalPoint:{...point,[key]:position/100}});
     }}/>
    </Box>)}
    <Button sx={{alignSelf:'flex-start'}} disabled={!value.focalPoint} onClick={()=>onChange({...value,focalPoint:null})}>Recentrer la couverture</Button>
   </Stack>:<Image unoptimized src={image} width={800} height={500} alt="" style={{width:'100%',height:'auto',maxHeight:240,objectFit:'cover'}}/>}
   {locales.map(locale=><TextField key={locale.code} label={'Texte alternatif de la couverture — '+locale.code.toUpperCase()} value={value.alt[locale.code]??''} onChange={event=>onChange({...value,alt:{...value.alt,[locale.code]:event.target.value}})} required={activeLocales.includes(locale.code)} slotProps={{htmlInput:{maxLength:4000,'data-editorial-field':'cover.alt.'+locale.code}}} helperText={activeLocales.includes(locale.code)?'Description de l’image obligatoire avant publication.':'Langue en préparation.'}/>)}
  </>}
 </Stack>;
}
