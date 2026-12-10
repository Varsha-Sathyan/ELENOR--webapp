const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const project = path.resolve(__dirname, '..');
const req = createRequire(path.join(project, 'app.js'));
let counter = 1;
const id = () => (counter++).toString(16).padStart(24, '0');
const categories = [], products = [];
const same = (a,b) => String(a) === String(b);
function matches(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('$ne' in value) return !same(row[key],value.$ne);
      if ('$regex' in value) return new RegExp(value.$regex,value.$options).test(row[key]);
      if ('$in' in value) return value.$in.some(v=>same(v,row[key]));
    }
    return key === 'updatedAt' ? new Date(row[key]).getTime() === new Date(value).getTime() : same(row[key],value);
  });
}
function query(rows, single, populate = false) {
  let offset=0, limit=Infinity, ordering=null, populateCategory=populate;
  const q = {
    select(){return q;}, sort(order){ordering=order;return q;}, skip(n){offset=n;return q;}, limit(n){limit=n;return q;},
    populate(){populateCategory=true;return q;},
    async lean(){let result=rows.map(r=>({...r}));if(ordering)result.sort((a,b)=>{for(const [k,d] of Object.entries(ordering)){if(a[k]<b[k])return -d;if(a[k]>b[k])return d;}return 0;});result=result.slice(offset,offset+limit);if(populateCategory)result=result.map(r=>({...r,category:categories.find(c=>same(c._id,r.category))}));return single?result[0]||null:result;},
    then(resolve,reject){return q.lean().then(resolve,reject);}
  };return q;
}
function model(rows, isCategory) {
  const m={
    find:filter=>query(rows.filter(r=>matches(r,filter))),
    findOne:filter=>query(rows.filter(r=>matches(r,filter)),true),
    countDocuments:async filter=>rows.filter(r=>matches(r,filter)).length,
    exists:async filter=>rows.some(r=>matches(r,filter)),
    async create(values){if(isCategory && rows.some(r=>!r.isDeleted && r.nameKey===values.nameKey)){const e=new Error('duplicate');e.code=11000;throw e;}const row={_id:id(),createdAt:new Date(counter*1000),updatedAt:new Date(counter*1000),isDeleted:false,...values};rows.push(row);return row;},
    async findOneAndUpdate(filter,update){const row=rows.find(r=>matches(r,filter));if(!row)return null;if(isCategory&&rows.some(r=>r!==row&&!r.isDeleted&&r.nameKey===update.$set.nameKey)){const e=new Error('duplicate');e.code=11000;throw e;}Object.assign(row,update.$set,{updatedAt:new Date()});return row;},
    async updateOne(filter,update){const row=rows.find(r=>matches(r,filter));if(!row)return{matchedCount:0};Object.assign(row,update.$set);return{matchedCount:1,modifiedCount:1};}
  };return m;
}
const Category=model(categories,true), Product=model(products,false);
for(const [name,value] of [['Category',Category],['Product',Product]])req.cache[req.resolve('./src/models/'+name)]={exports:value};
const validation=req('./src/services/catalogValidation');
const service=req('./src/services/catalogService');
const storefront=req('./src/services/productService');
const express=req('express'),session=req('express-session');
const app=express();app.set('view engine','ejs');app.set('views',path.join(project,'src/views'));app.use(express.urlencoded({extended:true,limit:'12mb'}));app.use(session({secret:'isolated-catalog-tests',resave:false,saveUninitialized:false}));
app.get('/fixture',(r,s)=>{r.session.isAdmin=true;r.session.adminToken='token';s.send('ok');});
app.use('/admin',req('./src/middleware/requireAdmin'),req('./src/middleware/toast'),req('./src/routes/catalogRoutes'));
let server;
(async()=>{
  const jpeg=Buffer.from([255,216,255,192,0,8,8,3,32,3,32,0,255,217]);
  const image='data:image/jpeg;base64,'+jpeg.toString('base64');
  assert.ok(validation.validProductImage(image));
  assert.ok(!validation.validProductImage('data:image/jpeg;base64,AAAA'));
  assert.ok(!validation.validProductImage('data:image/svg+xml;base64,PHN2Zz4='));
  const wrongSize=Buffer.from(jpeg);wrongSize[8]=31;
  assert.ok(!validation.validProductImage('data:image/jpeg;base64,'+wrongSize.toString('base64')));
  assert.throws(()=>validation.productImages({newImages:JSON.stringify([image,image])}),/at least 3/);
  assert.throws(()=>validation.productImages({newImages:JSON.stringify(Array(9).fill(image))}),/at most 8/);
  assert.throws(()=>validation.productImages({keepImages:'[99]',newImages:'[]'},[image]),/Invalid saved/);
  for(let n=0;n<23;n++)await service.saveCategory(null,{name:'Category '+n,description:'Fixture category'});
  let listed=await service.list(Category,{page:'2'});assert.equal(listed.rows.length,10);assert.equal(listed.total,23);assert.equal(listed.pages,3);assert.ok(listed.rows[0].createdAt>listed.rows[1].createdAt);
  assert.equal((await service.list(Category,{q:'Category 22'})).total,1);
  assert.equal((await service.list(Category,{q:'.*'})).total,0);
  assert.equal((await service.list(Category,{page:'999'})).options.page,3);
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.on('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(base+'/admin/categories',{redirect:'manual'})).headers.get('location'),'/admin/login');
  const cookie=(await fetch(base+'/fixture')).headers.get('set-cookie').split(';')[0];
  const call=(url,body)=>fetch(base+url,{method:body?'POST':'GET',redirect:'manual',headers:{cookie},body:body?new URLSearchParams(body):undefined});
  assert.equal((await call('/admin/categories',{name:'Unauthorized',description:''})).status,403);
  assert.equal((await call('/admin/categories',{_csrf:'token',name:'Category 1',description:''})).status,400);
  assert.equal((await call('/admin/categories',{_csrf:'token',name:'New category',description:'Created by fixture'})).status,303);
  const category=categories.at(-1);
  assert.equal((await call('/admin/categories/'+category._id,{_csrf:'token',name:'Updated category',description:'Edited'})).status,303);
  const searchHtml=await (await call('/admin/categories?q=Updated')).text();assert.ok(searchHtml.includes('Updated category'));assert.ok(searchHtml.includes('Clear / Cancel'));
  assert.equal((await call('/admin/categories/not-an-id/edit')).status,404);
  const values={_csrf:'token',name:'Test product',description:'Fixture description',category:category._id,price:'1200.50',stock:'5',newImages:JSON.stringify([image,image,image]),keepImages:'[]'};
  assert.equal((await call('/admin/products',values)).status,303);
  const product=products.at(-1);assert.equal(product.imageCount,3);
  assert.equal((await call('/admin/products/'+product._id+'/edit')).status,200);
  assert.equal((await call('/admin/products/'+product._id,{...values,name:'Edited product',newImages:'[]',keepImages:'[0,1,2]'})).status,303);
  assert.equal((await call('/admin/products/'+product._id,{...values,stock:'-1'})).status,400);
  assert.equal((await call('/admin/products/'+product._id,{...values,newImages:'[]',keepImages:'[0,1]'})).status,400);
  assert.equal((await storefront.getProducts()).length,1);
  assert.equal((await call('/admin/categories/'+category._id+'/delete',{_csrf:'token'})).status,303);
  assert.ok(category.isDeleted);assert.ok(category.deletedAt);assert.equal((await storefront.getProducts()).length,0);
  assert.equal((await call('/admin/products',values)).status,400);
  assert.equal((await call('/admin/products/'+product._id+'/delete',{_csrf:'token'})).status,303);
  assert.ok(product.isDeleted);assert.equal(products.length,1);
  assert.equal((await call('/admin/products/'+product._id+'/edit')).status,404);
  assert.equal((await service.list(Product,{})).total,0);
  console.log('PASS: category CRUD, duplicate names, escaped backend search, descending sort, pagination and clamping; product CRUD; min/max images, crop dimensions, CSRF, admin access; soft deletion and public catalog filtering. No real database changes.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server?.close());
