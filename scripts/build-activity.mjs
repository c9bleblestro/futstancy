import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
const r=await build({entryPoints:['activity/client.js'],bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,write:false});
await writeFile('src/activity-client.generated.ts','export const ACTIVITY_CLIENT = '+JSON.stringify(r.outputFiles[0].text)+';\n');
