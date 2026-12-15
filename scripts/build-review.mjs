#!/usr/bin/env node
// Compatibility entry. The distributed Skill owns the only implementation.
import {reviewCLI} from '../skills/winter-deck/scripts/build-review.mjs';
import {pathToFileURL} from 'node:url';
export {buildReview} from '../skills/winter-deck/scripts/build-review.mjs';
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await reviewCLI(process.argv.slice(2));
