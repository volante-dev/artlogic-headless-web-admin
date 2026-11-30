import {Skeleton,Stack} from '@mui/material';
export function AdminPageLoading(){return <Stack spacing={3} aria-busy="true" aria-label="Chargement de la page"><Skeleton animation={false} width="45%" height={48}/><Skeleton animation={false} variant="rounded" height={160}/></Stack>;}
