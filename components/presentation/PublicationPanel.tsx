"use client";
import {Button,Divider,Stack,Typography,Alert,Box} from "@mui/material";
import {usePresentationDraft} from "./usePresentationDraft";
import {useInstagramPublication} from "./InstagramPublicationReview";
import {PreviewAction} from "./PreviewAction";
import {PublicationHistory} from "./PublicationHistory";
export function PublicationPanel(){const state=usePresentationDraft(),publication=useInstagramPublication();
 return <Stack spacing={4}><Box><Typography variant="h1" component="h1">Apparence et pages</Typography><Typography>Préparez le thème et les pages, vérifiez l’aperçu, puis publiez l’ensemble en une seule fois.</Typography></Box>
 <Alert severity="info" icon={false}>Le logo et les textes du menu, gérés dans « Contenu du site », ont un effet immédiat. Ils ne font pas partie du brouillon de présentation.</Alert>
 <Box><Typography variant="h2" component="h2">Brouillon enregistré</Typography><Typography>Version {state.draft?.revision} · {state.draft?.activeReleaseId?"Une version du site est publiée.":"Le site utilise encore sa présentation initiale."}</Typography><Stack direction="row" spacing={2} useFlexGap sx={{mt:2,flexWrap:"wrap"}}><PreviewAction/><Button variant="outlined" disabled={state.teamDirty||state.busy||state.uncertain} onClick={publication.validate}>Vérifier le brouillon</Button><Button variant="contained" disabled={state.teamDirty||state.busy||state.uncertain} onClick={publication.publish}>Publier</Button></Stack></Box>
 {state.validation?.publishable&&<Alert severity="success">Le brouillon peut être publié. Aucune anomalie bloquante détectée.</Alert>}
 <Divider/><PublicationHistory/>{publication.dialog}
 </Stack>;
}
