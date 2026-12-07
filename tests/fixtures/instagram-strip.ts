import {readFile} from 'node:fs/promises';
export async function instagramStripFixture(){const path=process.env.E2E_PRESENTATION_FIXTURE;if(!path)throw Error('Isolated presentation fixture required');return JSON.parse(await readFile(path,'utf8')) as {siteOrigin:string;adminOrigin:string;linkBioImage:string;stripPosts:string[];stripPlacements:string[]};}
