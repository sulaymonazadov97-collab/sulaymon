const {chromium}=require('playwright');const fs=require('fs');const [,,k,n,port]=process.argv.map(Number);
(async()=>{fs.mkdirSync('frames',{recursive:true});const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.log('ERR',e.message);process.exit(1)});
await p.goto(`http://127.0.0.1:${port}/index.html?t=0&pr=2`);await p.waitForFunction('window.READY',null,{timeout:20000});
for(let f=+process.env.START+k;f<+process.env.END;f+=n){const o=`frames/${String(f).padStart(5,'0')}.jpg`;if(fs.existsSync(o))continue;await p.evaluate(t=>{renderAt(t)},f/30);await p.screenshot({path:o+'.tmp',type:'jpeg',quality:96});fs.renameSync(o+'.tmp',o)}await b.close();console.log('done',k)})()
