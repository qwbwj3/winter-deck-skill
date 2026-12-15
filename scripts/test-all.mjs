// Use explicit files for Node 18 (including Windows). New suites cannot silently miss the default run.
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const cwd=fileURLToPath(new URL('..',import.meta.url));
const files=readdirSync(new URL('../tests/',import.meta.url)).filter(n=>n.endsWith('.test.mjs')).sort().map(n=>'tests/'+n);
if(!files.length)throw Error('未找到测试文件');
const r=spawnSync(process.execPath,['--test',...files],{cwd,stdio:'inherit'});
if(r.error)throw r.error;
process.exitCode=r.status??1;
