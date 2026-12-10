const definitions=[{key:'travel',label:'Travel size',volume:30},{key:'standard',label:'Standard size',volume:100},{key:'large',label:'Large size',volume:200}];
const validVariant=value=>definitions.some(variant=>variant.key===value);
const round=value=>Math.round((value+Number.EPSILON)*100)/100;
function defaultVariants(){return definitions.map(({key})=>({key,price:null,stock:null,enabled:true}));}
function presentVariants(product){
 return definitions.map(definition=>{
  const saved=(product.variants||[]).find(variant=>variant.key===definition.key)||{};
  const originalPrice=definition.key==='standard'||saved.price==null?product.price:saved.price;
  return {...definition,enabled:saved.enabled!==false,originalPrice,price:round(originalPrice*(1-(product.discountPercent||0)/100)),stock:saved.enabled===false?0:Math.min(product.stock,saved.stock==null?product.stock:saved.stock)};
 });
}
function cartKey(slug,variant){return variant==='standard'?slug:slug+'~'+variant;}
function parseCartKey(key){
 if(typeof key!=='string')return null;
 const [slug,variant='standard',extra]=key.split('~');
 if(extra!==undefined||!/^[a-z0-9][a-z0-9-]{0,120}$/.test(slug)||!validVariant(variant))return null;
 return {key,slug,variant};
}
function resolveVariant(product,key){
 const variantKey=key||product.defaultVariant||'standard';
 if(!validVariant(variantKey))return null;
 // Older sessions and isolated fixtures without variant data use the standard size.
 return (product.variants||[]).find(variant=>variant.key===variantKey)||(!product.variants?.length?{...definitions.find(v=>v.key===variantKey),price:product.price,originalPrice:product.originalPrice??product.price,stock:product.stock,enabled:true}:null);
}
function quantityForProduct(cart,slug,exceptKey){return Object.entries(cart).reduce((sum,[key,quantity])=>{const parsed=parseCartKey(key);return sum+(parsed?.slug===slug&&key!==exceptKey&&Number.isInteger(quantity)&&quantity>0?quantity:0);},0);}
function adminVariants(body){
 return definitions.map(({key})=>{
  const priceValue=body['variant_'+key+'_price'];const stockValue=body['variant_'+key+'_stock'];
  const price=key==='standard'||priceValue===undefined||priceValue===''?null:Number(priceValue);
  const stock=stockValue===undefined||stockValue===''?null:Number(stockValue);
  if(price!==null&&(typeof priceValue!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(priceValue)||price<=0||price>10000000))throw new Error('Enter a valid '+key+' size price.');
  if(stock!==null&&(typeof stockValue!=='string'||!/^\d{1,7}$/.test(stockValue)||stock>1000000))throw new Error('Enter a whole-number stock limit for '+key+' size.');
  return {key,price,stock,enabled:body['variant_'+key+'_enabled']!=='false'};
 });
}
module.exports={definitions,defaultVariants,presentVariants,validVariant,cartKey,parseCartKey,resolveVariant,quantityForProduct,adminVariants};
