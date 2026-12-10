class ShopError extends Error {}
const validSlug=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,120}$/.test(value);
const escapeRegex=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const skinTypes=[['','All skin types'],['combination','Combination skin'],['oily','Oily skin'],['dry','Dry skin'],['sensitive','Sensitive skin']];
const priceBands=[['','All prices',null,null],['0-500','₹0 – ₹500',0,500],['500-1000','₹500 – ₹1,000',500,1000],['1000-2000','₹1,000 – ₹2,000',1000,2000],['2000-5000','₹2,000 – ₹5,000',2000,5000],['5000+','₹5,000+',5000,null]];
const sorts={all:{createdAt:-1,_id:-1},latest:{createdAt:-1,_id:-1},popular:{reviewCount:-1,averageRating:-1,createdAt:-1,_id:-1},'price-low':{effectivePrice:1,_id:1},'price-high':{effectivePrice:-1,_id:1},'a-z':{name:1,_id:1},'z-a':{name:-1,_id:-1}};
function listingOptions(query){
 const options={q:typeof query.q==='string'?query.q.trim().slice(0,100):'',category:typeof query.category==='string'?query.category:'',brand:typeof query.brand==='string'?query.brand.trim().slice(0,80):'',min:typeof query.min==='string'?query.min.trim():'',max:typeof query.max==='string'?query.max.trim():'',sort:typeof query.sort==='string'&&Object.hasOwn(sorts,query.sort)?query.sort:'all',skin:typeof query.skin==='string'?query.skin:'',priceBand:typeof query.priceBand==='string'?query.priceBand:'',page:typeof query.page==='string'&&/^\d{1,8}$/.test(query.page)?Math.max(1,Number(query.page)):1};
 if(options.category&&!/^[a-f0-9]{24}$/i.test(options.category))throw new ShopError('Choose a valid category.');
 if(!skinTypes.some(([key])=>key===options.skin))throw new ShopError('Choose a valid skin type.');
 if(!priceBands.some(([key])=>key===options.priceBand))throw new ShopError('Choose a valid price range.');
 for(const field of ['min','max'])if(options[field]&&(!/^\d{1,8}(?:\.\d{1,2})?$/.test(options[field])||Number(options[field])>10000000))throw new ShopError('Enter a price range from ₹0 to ₹10,000,000.');
 if(options.min&&options.max&&Number(options.min)>Number(options.max))throw new ShopError('Minimum price cannot exceed maximum price.');
 return options;
}
function reviewInput(body){if(typeof body.rating!=='string'||!/^[1-5]$/.test(body.rating))throw new ShopError('Choose a rating from 1 to 5.');if(typeof body.comment!=='string'||body.comment.trim().length<10||body.comment.trim().length>2000)throw new ShopError('Write a review of 10–2000 characters.');return{rating:Number(body.rating),comment:body.comment.trim()};}
module.exports={ShopError,validSlug,escapeRegex,sorts,listingOptions,reviewInput,skinTypes,priceBands};
