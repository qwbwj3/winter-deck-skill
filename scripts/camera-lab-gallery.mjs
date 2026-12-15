#!/usr/bin/env node
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {buildGallery} from '../skills/winter-deck/scripts/camera-lab-gallery.mjs';
export {plain,buildGallery} from '../skills/winter-deck/scripts/camera-lab-gallery.mjs';
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==3)throw Error('node scripts/camera-lab-gallery.mjs <已构建完整组件的目录>');
 console.log(await buildGallery(path.resolve(process.argv[2])))
}
