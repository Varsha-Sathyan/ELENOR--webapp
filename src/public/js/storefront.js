const zoomDialog=document.getElementById('image-zoom');
if(zoomDialog){
  const image=zoomDialog.querySelector('[data-zoom-preview]'),range=zoomDialog.querySelector('[data-zoom-range]');
  document.querySelectorAll('[data-zoom-image]').forEach(button=>button.addEventListener('click',()=>{image.src=button.dataset.zoomImage;range.value='100';image.style.width='100%';zoomDialog.showModal();}));
  range.addEventListener('input',()=>{image.style.width=range.value+'%';});
  zoomDialog.querySelector('[data-close-zoom]').addEventListener('click',()=>zoomDialog.close());
  zoomDialog.addEventListener('click',event=>{if(event.target!==zoomDialog)return;const r=zoomDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)zoomDialog.close();});
}
const detail=document.querySelector('[data-product-detail]');
if(detail){
 const options=[...detail.querySelectorAll('[data-variant-option]')],money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
 const quantity=detail.querySelector('[data-detail-quantity]'),minus=detail.querySelector('[data-quantity-minus]'),plus=detail.querySelector('[data-quantity-plus]');let checking=false;
 const selected=()=>options.find(option=>option.checked);
 function updateQuantity(){const option=selected();if(!option||!quantity)return;const maximum=Math.max(1,Math.min(Number(quantity.dataset.maximum),Number(option.dataset.stock)));quantity.max=String(maximum);let value=Number(quantity.value);if(!Number.isInteger(value)||value<1)value=1;if(value>maximum)value=maximum;quantity.value=String(value);minus.disabled=value<=1;plus.disabled=value>=maximum||option.dataset.enabled==='false'||Number(option.dataset.stock)<=0;}
 function showVariant(){
  const option=selected();if(!option)return;const stock=Number(option.dataset.stock),enabled=option.dataset.enabled!=='false';
  detail.querySelector('[data-size-heading]').textContent=option.dataset.label;
  detail.querySelector('[data-variant-price]').textContent=money.format(Number(option.dataset.price));detail.querySelector('[data-variant-original]').textContent=money.format(Number(option.dataset.original));
  const label=detail.querySelector('[data-stock-status]');label.textContent=!enabled?'This size is unavailable':stock>0?'In stock · '+stock+' available':'Sold out / Out of stock';label.classList.toggle('sold-out',!enabled||stock<=0);
  const button=detail.querySelector('[data-stock-button]');button.disabled=!enabled||stock<=0;button.textContent=!enabled?'Size unavailable':stock<=0?'Out of stock':'Add to Bag';updateQuantity();
 }
 options.forEach(option=>option.addEventListener('change',()=>{showVariant();const url=new URL(window.location.href);url.searchParams.set('variant',option.value);window.history.replaceState(null,'',url);}));
 minus?.addEventListener('click',()=>{quantity.value=String(Number(quantity.value)-1);updateQuantity();});plus?.addEventListener('click',()=>{quantity.value=String(Number(quantity.value)+1);updateQuantity();});quantity?.addEventListener('change',updateQuantity);showVariant();
 async function check(){
  if(checking||document.hidden)return;checking=true;
  try{const response=await fetch(detail.dataset.statusUrl,{cache:'no-store'});if(response.status===404){window.location.replace('/products');return;}if(!response.ok)return;const state=await response.json();if(!state.available){window.location.replace('/products');return;}
   if(Array.isArray(state.variants))for(const option of options){const variant=state.variants.find(v=>v.key===option.value);if(!variant){option.dataset.enabled='false';option.disabled=true;continue;}option.dataset.stock=variant.stock;option.dataset.price=variant.price;option.dataset.original=variant.originalPrice;option.dataset.enabled=String(variant.enabled);option.disabled=!variant.enabled;const card=option.closest('.volume-card');card.querySelector('[data-option-price]').textContent=money.format(variant.price);card.querySelector('[data-option-availability]').textContent=!variant.enabled?'Unavailable':variant.stock<=0?'Out of stock':'';}
   showVariant();
  }catch{/* Retry after temporary connection issues. */}finally{checking=false;}
 }
 setInterval(check,15000);document.addEventListener('visibilitychange',check);window.addEventListener('pageshow',check);
}
document.querySelectorAll('[data-panel-open]').forEach(button=>button.addEventListener('click',()=>document.getElementById(button.dataset.panelOpen)?.showModal()));
document.querySelectorAll('.shop-panel').forEach(panel=>{panel.querySelector('[data-panel-close]').addEventListener('click',()=>panel.close());panel.addEventListener('click',event=>{if(event.target!==panel)return;const r=panel.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)panel.close();});});
