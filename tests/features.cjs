const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const projectRoot = require('node:path').resolve(__dirname, '..');
const req = createRequire(require('node:path').join(projectRoot, 'app.js'));
const Banner = req('./src/models/Banner');
const User = req('./src/models/User');
const fixtureProduct={_id:'1234567890abcdef12345678',name:'Radiance Serum',slug:'radiance-serum',category:'Botanical Elixir',categoryId:'1234567890abcdef00000001',description:'Fixture serum',price:2400,stock:20,images:['/images/home/radiance-serum.jpg'],highlights:[]};
req.cache[req.resolve('./src/services/productService')]={loaded:true,exports:{
 price:new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}),round:n=>Math.round(n*100)/100,
 getProducts:async()=>[fixtureProduct],getProduct:async()=>fixtureProduct,relatedProducts:async()=>[],
 listProducts:async query=>({products:[fixtureProduct],options:{q:'',category:'',brand:'',min:'',max:'',sort:'all',skin:'',priceBand:'',page:1},total:1,pages:1,categories:[],brands:[]})
}};
req.cache[req.resolve('./src/services/reviewService')]={loaded:true,exports:{getReviews:async()=>({reviews:[],count:0,average:0,pages:1,page:1})}};
req.cache[req.resolve('./src/services/categoryService')]={loaded:true,exports:{storefrontCategories:async()=>[{_id:'1234567890abcdef00000001',name:'Serums'},{_id:'1234567890abcdef00000002',name:'Cleansers'},{_id:'1234567890abcdef00000003',name:'Toners'},{_id:'1234567890abcdef00000004',name:'Night Creams'},{_id:'1234567890abcdef00000005',name:'Perfumes'}]}};
const crypto = require('node:crypto');
const records = new Map();
Banner.find = () => ({ lean: async () => [...records.values()] });
Banner.updateOne = async ({key}, {$set}) => { records.set(key, {key,...$set}); return {modifiedCount:1}; };
Banner.deleteOne = async ({key}) => records.delete(key);
const service = req('./src/services/bannerService');
process.env.SESSION_SECRET = 'isolated-feature-tests';
const app = req('./src/app');
// An isolated fixture establishes an admin session; no real credentials or accounts.

const express = req('express');
const session = req('express-session');
const adminApp = express();
adminApp.set('view engine','ejs'); adminApp.set('views',require('node:path').join(projectRoot,'src/views'));
adminApp.use(express.urlencoded({extended:true}));
adminApp.use(session({secret:'isolated-admin-feature-tests',resave:false,saveUninitialized:false}));
adminApp.get('/fixture',(r,s)=>{r.session.isAdmin=true;r.session.adminToken='fixture-token';s.send('ok');});
adminApp.use('/admin',req('./src/middleware/toast'), req('./src/routes/adminRoutes'));
let server, adminServer;
(async()=>{
  server=app.listen(0,'127.0.0.1'); adminServer=adminApp.listen(0,'127.0.0.1');
  await Promise.all([new Promise(r=>server.on('listening',r)),new Promise(r=>adminServer.on('listening',r))]);
  const base='http://127.0.0.1:'+server.address().port;
  for (const p of ['/home','/products','/search','/products/radiance-serum']) {
    const r=await fetch(base+p);assert.equal(r.status,200,p);
  }
  const productsHtml=await (await fetch(base+'/products')).text();
  assert.ok(!productsHtml.includes('id="search-query"'));assert.ok(productsHtml.includes('id="filter-panel"'));assert.ok(productsHtml.includes('Combination skin'));assert.ok(productsHtml.includes('Sensitive skin'));assert.ok(productsHtml.includes('id="sort-panel"'));assert.ok(productsHtml.includes('Popular'));
  const searchHtml=await (await fetch(base+'/search')).text();assert.ok(searchHtml.includes('id="search-query"'));assert.ok(searchHtml.includes('Find your next favourite'));
  const redirected=await fetch(base+'/products?q=serum',{redirect:'manual'});assert.equal(redirected.headers.get('location'),'/search?q=serum');
  for (const [p,method] of [['/cart','GET'],['/cart/radiance-serum','POST']]) {
    const r=await fetch(base+p,{method,redirect:'manual'});assert.equal(r.headers.get('location'),'/login');
  }
  assert.equal((await fetch(base+'/admin/banners',{redirect:'manual'})).headers.get('location'),'/admin/login');
  const adminBase='http://127.0.0.1:'+adminServer.address().port;
  const fixture=await fetch(adminBase+'/fixture');const cookie=fixture.headers.get('set-cookie').split(';')[0];
  const post=body=>fetch(adminBase+'/admin/banners/hero-copy',{method:'POST',headers:{cookie},body:new URLSearchParams(body),redirect:'manual'});
  assert.equal((await post({title:'invalid'})).status,403);
  assert.equal((await post({_csrf:'fixture-token',title:''})).status,400);
  const copy={eyebrow:'NEW COLLECTION',title:'Fresh homepage',quote:'A new ritual',description:'Updated by an admin.'};
  assert.equal((await post({_csrf:'fixture-token',...copy})).status,303);
  const adminHtml=await (await fetch(adminBase+'/admin/banners',{headers:{cookie}})).text();
  assert.ok(adminHtml.includes('Homepage banner updated successfully.'));
  assert.ok(adminHtml.includes('Main banner'));
  const homeHtml=await (await fetch(base+'/home')).text();assert.ok(homeHtml.includes('Fresh homepage'));
  assert.ok(!service.validImage('data:image/svg+xml;base64,PHN2Zz4='));
  assert.ok(!service.validImage('data:image/png;base64,'+Buffer.from('not a real image').toString('base64')));
  const png='data:image/png;base64,'+Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]).toString('base64');
  assert.ok(service.validImage(png));
  const saved=await fetch(adminBase+'/admin/banners/image-0',{method:'POST',headers:{cookie},body:new URLSearchParams({_csrf:'fixture-token',image:png}),redirect:'manual'});
  assert.equal(saved.status,303);assert.equal((await service.getHomepage()).images['image-0'],png);
  await fetch(adminBase+'/admin/banners/image-0',{method:'POST',headers:{cookie},body:new URLSearchParams({_csrf:'fixture-token',action:'reset'}),redirect:'manual'});
  assert.equal((await service.getHomepage()).images['image-0'],service.slots[0].fallback);
  let created=false, destination;
  User.create=async()=>{created=true;return{id:'fixture-user'};};
  const otp='1234';const fixtureSession={pendingSignup:{email:'fixture@example.invalid',fullName:'Fixture User',password:'hash',attempts:0,expiresAt:Date.now()+60000,otpHash:crypto.createHash('sha256').update(otp).digest('hex')},save(callback){callback();}};
  await req('./src/controllers/authController').verifyOtp({body:{otp},session:fixtureSession},{redirect(status,path){destination=path;}},e=>{throw e;});
  assert.ok(created);assert.equal(destination,'/login');assert.ok(!fixtureSession.userId);assert.ok(!fixtureSession.pendingSignup);assert.match(fixtureSession.toast,/Registration successful/);
  console.log('PASS: guest home/products; cart login requirement; registration redirects without auto-login; admin protection/CSRF; banner text/image save, preview and restore; image validation; one-time toast. No real database writes or emails.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server?.close();adminServer?.close();});
