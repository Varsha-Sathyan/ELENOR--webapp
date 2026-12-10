const { getProducts, round } = require('./productService');
const { ShopError } = require('./shopValidation');
const { parseCartKey, resolveVariant, quantityForProduct } = require('./variantService');
const MAX_QUANTITY=10;
function checkedQuantity(value) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_QUANTITY) throw new ShopError('Quantity must be from 1 to '+MAX_QUANTITY+'.');
  return value;
}
function nextQuantity(action, current, requested, stock) {
  let quantity;
  if (action === 'add') { const amount=requested===undefined?1:typeof requested==='string'&&/^\d{1,2}$/.test(requested)?Number(requested):NaN; checkedQuantity(amount); quantity=current+amount; }
  else if (action === 'increment') quantity=current+1;
  else if (action === 'decrement') quantity=current-1;
  else if (action === 'set' && typeof requested === 'string' && /^\d{1,2}$/.test(requested)) quantity=Number(requested);
  else throw new ShopError('Choose a valid cart action.');
  if (action === 'decrement' && quantity === 0) return 0;
  checkedQuantity(quantity);
  if (stock <= 0) throw new ShopError('This product is sold out. Remove it from your cart to continue.');
  if (quantity > stock) throw new ShopError('Only '+stock+' unit(s) are currently available.');
  return quantity;
}
function totals(lines, code, now=Date.now()) {
  let subtotal=0, discount=0, eligible=false;
  for (const line of lines) {
    if (!line.product) continue;
    const amount=round(line.product.price*line.quantity);subtotal+=amount;
    const p=line.product;
    if (code && p.couponCode===code && p.couponPercent>0 && p.couponExpiresAt && new Date(p.couponExpiresAt).getTime()>now) {
      discount+=round(amount*p.couponPercent/100);eligible=true;
    }
  }
  return {subtotal:round(subtotal),discount:round(discount),total:round(subtotal-discount),couponEligible:eligible};
}
async function buildCart(cart={}, coupon='') {
  const entries=Object.entries(cart).map(([key,quantity])=>({parsed:parseCartKey(key),quantity})).filter(entry=>entry.parsed);
  const products=entries.length?await getProducts([...new Set(entries.map(entry=>entry.parsed.slug))]):[];
  const bySlug=new Map(products.map(p=>[p.slug,p]));
  const lines=entries.map(({parsed,quantity:raw})=>{
    const {key,slug,variant:variantId}=parsed;
    const base=bySlug.get(slug)||null;
    const variant=base?resolveVariant(base,variantId):null;
    const product=base&&variant?{...base,price:variant.price,originalPrice:variant.originalPrice,stock:variant.enabled?variant.stock:0}:null;
    const quantity=Number.isInteger(raw)&&raw>0?raw:1;
    const other=quantityForProduct(cart,slug,key);
    const limit=base&&variant?Math.max(0,Math.min(MAX_QUANTITY-other,base.stock-other,variant.stock)):0;
    let issue=null;
    if(!product)issue='This product or size is no longer available.';
    else if(!variant.enabled)issue='This size is no longer available. Remove it from your cart.';
    else if(product.stock<=0)issue='Out of stock. Remove this product before checkout.';
    else if(quantity>variant.stock||quantity+other>base.stock)issue='Stock has changed. Reduce quantities across the sizes of this product.';
    else if(quantity+other>MAX_QUANTITY)issue='Maximum '+MAX_QUANTITY+' units per product across all sizes.';
    return {key,slug,variantId,variantLabel:variant?variant.label+' · '+variant.volume+' ml':'Unavailable size',product,quantity,issue,limit};
  });
  return {lines,...totals(lines,coupon),coupon,canCheckout:lines.length>0&&lines.every(line=>!line.issue),MAX_QUANTITY};
}
module.exports={MAX_QUANTITY,checkedQuantity,nextQuantity,totals,buildCart};
