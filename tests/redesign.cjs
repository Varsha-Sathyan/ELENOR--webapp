const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const project=path.join(__dirname,'..');
const context={window:{matchMedia:()=>({matches:false})},document:{querySelector:()=>null}};
vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(project,'src/public/js/editorial.js'),'utf8'),context);
assert.equal(context.railTarget(0,200,460,1),200);
assert.equal(context.railTarget(200,200,460,1),0);
assert.equal(context.railTarget(0,200,460,-1),200);
assert.equal(context.railTarget(200,800,300,1),500);
assert.equal(context.railTarget(500,800,300,-1),200);
assert.equal(context.railTarget(0,0,300,1),0);
console.log('PASS: moving product row handles few products, end wrapping and back/forward navigation.');

const home=fs.readFileSync(path.join(project,'src/views/home.ejs'),'utf8');assert.ok(home.includes('homepage.slides[1]'));assert.ok(home.includes('homepage.slides[2]'));
