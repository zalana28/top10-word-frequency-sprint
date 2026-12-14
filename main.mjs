// The brief names main.mjs; the make.fun Node 22 runtime runs main.ts.
// The program itself lives in main.ts (plain JavaScript, no types to strip),
// so this file just hands over to it — `node main.mjs < sample.txt` and
// `node main.ts` run exactly the same code.
import './main.ts';
