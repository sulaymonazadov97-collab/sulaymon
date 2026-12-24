const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const types={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'};
const srv=http.createServer((q,s)=>{const f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(__dirname)||!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0,'127.0.0.1',async()=>{
 const [,,out,...ts]=process.argv;fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('console',m=>console.log('>',m.text()));p.on('pageerror',e=>{console.log('ERR',e.message);process.exit(1)});
 await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?t=0&pr=${process.env.PR||1}`);await p.waitForFunction('window.READY',null,{timeout:20000});
 for(const t of ts){const s=Date.now();await p.evaluate(t=>{t<0?cover():renderAt(t)},+t);await p.screenshot({path:`${out}/${String((+t).toFixed(2)).padStart(5,'0')}.jpg`,type:'jpeg',quality:92});console.log(t,Date.now()-s,'ms')}
 await b.close();srv.close()});
