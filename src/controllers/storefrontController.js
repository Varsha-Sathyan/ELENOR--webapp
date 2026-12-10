const catalog=require('../services/productService');
const cartService=require('../services/cartService');
const {getReviews}=require('../services/reviewService');
const {ShopError,validSlug,reviewInput}=require('../services/shopValidation');
const User=require('../models/User');
const Review=require('../models/Review');
const variants=require('../services/variantService');
const {randomBytes}=require('node:crypto');
const save=req=>new Promise((resolve,reject)=>req.session.save(error=>error?reject(error):resolve()));
function csrf(req,res){if(!req.session.cartToken||req.body._csrf!==req.session.cartToken){res.sendStatus(403);return false;}return true;}
async function redirectMessage(req,res,url,message,error=false){req.session[error?'shopError':'toast']=message;await save(req);return res.redirect(303,url);}
exports.prepareStorefront=(req,res,next)=>{
  res.set('Cache-Control','no-store');req.session.cartToken ||= randomBytes(32).toString('hex');
  res.locals.signedIn=Boolean(req.session.userId);res.locals.cartToken=req.session.cartToken;
  res.locals.money=amount=>catalog.price.format(amount);res.locals.shopError=req.session.shopError||null;delete req.session.shopError;
  next();
};
exports.showHome=async(req,res,next)=>{try{const [products,homepage,categories]=await Promise.all([catalog.getProducts(),require('../services/bannerService').getHomepage(),require('../services/categoryService').storefrontCategories()]);res.render('home',{products:products.slice(0,8),homepage,categories});}catch(error){next(error);}};
async function renderListing(req,res,next,searchPage){
 try{
  if(!searchPage&&typeof req.query.q==='string'&&req.query.q.trim())return res.redirect(303,'/search?'+new URLSearchParams(req.query));
  const filters=require('../services/shopValidation');
  const query=searchPage?req.query:{...req.query,q:''};
  res.render('shop',{page:'products',title:searchPage?'Search ELENOR':'Our Products',searchPage,skinTypes:filters.skinTypes,priceBands:filters.priceBands,...await catalog.listProducts(query)});
 }catch(error){if(error instanceof ShopError){try{const filters=require('../services/shopValidation');return res.status(400).render('shop',{page:'products',title:searchPage?'Search ELENOR':'Our Products',searchPage,skinTypes:filters.skinTypes,priceBands:filters.priceBands,...await catalog.listProducts({}),shopError:error.message});}catch(failure){return next(failure);}}next(error);}
}
exports.listProducts=(req,res,next)=>renderListing(req,res,next,false);
exports.searchProducts=(req,res,next)=>renderListing(req,res,next,true);
exports.showProduct=async(req,res,next)=>{
  try{
    const product=validSlug(req.params.slug)?await catalog.getProduct(req.params.slug):null;
    if(!product)return await redirectMessage(req,res,'/products','This product is unavailable. Please choose another product.',true);
    const [reviews,related]=await Promise.all([getReviews(product._id,req.query.reviewsPage),catalog.relatedProducts(product)]);
    const selectedVariant=variants.resolveVariant(product,req.query.variant)||variants.resolveVariant(product);
    res.render('shop',{page:'product',title:product.name,product,selectedVariant,reviewData:reviews,related,MAX_QUANTITY:cartService.MAX_QUANTITY});
  }catch(error){next(error);}
};
exports.productStatus=async(req,res,next)=>{
  try{res.set('Cache-Control','no-store');const p=validSlug(req.params.slug)?await catalog.getProduct(req.params.slug):null;if(!p)return res.status(404).json({available:false});res.json({available:true,stock:p.stock,price:p.price,variants:p.variants,defaultVariant:p.defaultVariant});}catch(error){next(error);}
};
exports.showCart=async(req,res,next)=>{try{res.render('shop',{page:'cart',title:'Shopping Bag',cart:await cartService.buildCart(req.session.cart,req.session.cartCoupon)});}catch(error){next(error);}};
exports.updateCart=async(req,res,next)=>{
  try{
    if(!csrf(req,res))return;
    if(!validSlug(req.params.slug))return res.sendStatus(400);
    const slug=req.params.slug,cart=req.session.cart ||= {};
    const variantId=req.body.variant||'standard';
    if(!variants.validVariant(variantId))return res.sendStatus(400);
    const key=variants.cartKey(slug,variantId);
    if(req.body.action==='remove'){
      delete cart[key];return await redirectMessage(req,res,'/cart','Product removed from your cart.');
    }
    const product=await catalog.getProduct(slug);
    if(!product)return await redirectMessage(req,res,'/products','This product is blocked or no longer available.',true);
    const variant=variants.resolveVariant(product,variantId);
    if(!variant||!variant.enabled)return await redirectMessage(req,res,'/products/'+slug,'This size is no longer available.',true);
    const current=Object.hasOwn(cart,key)&&Number.isInteger(cart[key])?cart[key]:0;
    const other=variants.quantityForProduct(cart,slug,key);
    let quantity;
    try{quantity=cartService.nextQuantity(req.body.action,current,req.body.quantity,variant.stock);if(quantity+other>cartService.MAX_QUANTITY)throw new ShopError('Maximum '+cartService.MAX_QUANTITY+' units per product across all sizes.');if(quantity+other>product.stock)throw new ShopError('Only '+product.stock+' units are available across all sizes.');}
    catch(error){if(error instanceof ShopError)return await redirectMessage(req,res,'/cart',error.message,true);throw error;}
    if(quantity){
      const result=await User.updateOne({_id:req.session.userId,isBlocked:{$ne:true}},{$pull:{wishlist:product._id}});
      if(!result.matchedCount)return req.session.destroy(error=>error?next(error):res.redirect(303,'/login'));
      cart[key]=quantity;
    }else delete cart[key];
    return await redirectMessage(req,res,'/cart',req.body.action==='add'?'Successfully added to cart.':'Cart quantity updated.');
  }catch(error){next(error);}
};
exports.applyCoupon=async(req,res,next)=>{
  try{
    if(!csrf(req,res))return;
    if(req.body.action==='remove'){delete req.session.cartCoupon;return await redirectMessage(req,res,'/cart','Coupon removed.');}
    const code=typeof req.body.code==='string'?req.body.code.trim().toUpperCase():'';
    if(!/^[A-Z0-9-]{3,20}$/.test(code))return await redirectMessage(req,res,'/cart','Enter a valid coupon code.',true);
    const cart=await cartService.buildCart(req.session.cart,code);
    if(!cart.canCheckout||!cart.couponEligible)return await redirectMessage(req,res,'/cart','This coupon is expired or does not apply to the available products in your cart.',true);
    req.session.cartCoupon=code;return await redirectMessage(req,res,'/cart','Coupon applied successfully.');
  }catch(error){next(error);}
};
exports.checkout=async(req,res,next)=>{
  try{const cart=await cartService.buildCart(req.session.cart,req.session.cartCoupon);if(!cart.canCheckout)return await redirectMessage(req,res,'/cart','Review your cart: remove unavailable items and correct quantities before checkout.',true);res.render('shop',{page:'checkout',title:'Checkout Review',cart});}catch(error){next(error);}
};
exports.showWishlist=async(req,res,next)=>{
  try{const user=await User.findById(req.session.userId).select('wishlist').lean();const products=(await catalog.getProducts()).filter(p=>(user?.wishlist||[]).some(id=>String(id)===String(p._id)));res.render('shop',{page:'wishlist',title:'My Wishlist',products});}catch(error){next(error);}
};
exports.updateWishlist=async(req,res,next)=>{
  try{
    if(!csrf(req,res))return;
    const product=validSlug(req.params.slug)?await catalog.getProduct(req.params.slug):null;
    if(!product)return await redirectMessage(req,res,'/products','This product is no longer available.',true);
    if(!['add','remove'].includes(req.body.action))return res.sendStatus(400);
    const filter={_id:req.session.userId,isBlocked:{$ne:true}};
    if(req.body.action==='add')filter['wishlist.99']={$exists:false};
    const result=await User.updateOne(filter,req.body.action==='add'?{$addToSet:{wishlist:product._id}}:{$pull:{wishlist:product._id}});
    if(!result.matchedCount)return await redirectMessage(req,res,'/wishlist','Your wishlist can contain up to 100 products.',true);
    return await redirectMessage(req,res,'/wishlist',req.body.action==='add'?'Product saved to your wishlist.':'Product removed from your wishlist.');
  }catch(error){next(error);}
};
exports.saveReview=async(req,res,next)=>{
  try{
    if(!csrf(req,res))return;
    const product=validSlug(req.params.slug)?await catalog.getProduct(req.params.slug):null;
    if(!product)return await redirectMessage(req,res,'/products','This product is no longer available.',true);
    let input;try{input=reviewInput(req.body);}catch(error){if(error instanceof ShopError)return await redirectMessage(req,res,'/products/'+product.slug,error.message,true);throw error;}
    await Review.updateOne({product:product._id,user:req.session.userId},{$set:input},{upsert:true,runValidators:true});
    return await redirectMessage(req,res,'/products/'+product.slug+'#reviews','Your review has been saved.');
  }catch(error){if(error.code===11000)return res.redirect(303,'/products/'+req.params.slug+'#reviews');next(error);}
};
