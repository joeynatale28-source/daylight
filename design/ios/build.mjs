import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { W, H } from './lib.mjs';
const only = process.argv[2];
const mods = [];
for (const f of ['screens1.mjs','screens2.mjs','screens3.mjs']) if (fs.existsSync(new URL('./'+f, import.meta.url))) mods.push(await import('./'+f));
const LIST = mods.flatMap(m => m.LIST || []);
const out = path.resolve(process.env.OUT || './out');
const b = await puppeteer.launch({executablePath: process.env.CHROME_PATH, args:['--no-sandbox']});
const p = await b.newPage();
await p.setViewport({width:W,height:H,deviceScaleFactor:Number(process.env.DSF||3)});
for (const [num, name, fn] of LIST) {
  if (only && !`${num}-${name}`.includes(only)) continue;
  for (const [th, dir] of [['light','Light'],['dark','Dark']]) {
    fs.mkdirSync(`${out}/${dir}`, {recursive:true});
    await p.setContent(fn(th), {waitUntil:'load'});
    await p.screenshot({path:`${out}/${dir}/${num}-${name}.png`});
  }
  console.log(num, name);
}
await b.close();
