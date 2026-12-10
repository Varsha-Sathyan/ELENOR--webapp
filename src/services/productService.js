const Product = require('../models/Product');
const Category = require('../models/Category');
const { presentVariants } = require('./variantService');
const { listingOptions, sorts, escapeRegex, priceBands } = require('./shopValidation');
const price = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const visible = { isDeleted: false, isBlocked: { $ne: true }, isListed: { $ne: false } };
const fields = 'name slug description price stock category imageCount variants demoReviews brand skinTypes discountPercent highlights couponCode couponPercent couponExpiresAt isDeleted isListed isBlocked updatedAt';
const categoryVisible = category => category && !category.isDeleted && category.isBlocked !== true && category.isListed !== false;
const round = amount => Math.round((amount + Number.EPSILON) * 100) / 100;
function present(product) {
  const variants=presentVariants(product);
  const defaultVariant=variants.find(v=>v.key==='standard'&&v.enabled)?.key||variants.find(v=>v.enabled)?.key||'standard';
  return { ...product, variants, defaultVariant, demoReviews:product.demoReviews||require('./demoReviews').demoReviews(), categoryId: String(product.category?._id || product.category), category: product.category?.name || '',
    originalPrice: product.price, price: round(product.price * (1 - (product.discountPercent || 0) / 100)),
    brand: product.brand || '', highlights: product.highlights || [],
    images: Array.from({length: product.imageCount || 0}, (_,index) => '/product-images/'+product._id+'/'+index)
  };
}
async function getProducts(slugs) {
  const categories = await Category.find(visible).select('_id').lean();
  const filter = { ...visible, category: { $in: categories.map(c=>c._id) } };
  if (slugs) filter.slug = { $in: slugs };
  const products = await Product.find(filter).select(fields).populate('category','name').sort({createdAt:-1,_id:-1}).lean();
  return products.map(present);
}
async function getProduct(slug) {
  const product = await Product.findOne({ ...visible, slug }).select(fields).populate('category','name isDeleted isBlocked isListed').lean();
  return product && categoryVisible(product.category) ? present(product) : null;
}
function listingPipeline(options) {
  const pipeline = [
    { $match: visible },
    { $project: { images: 0 } },
    { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'categoryDoc' } },
    { $unwind: '$categoryDoc' },
    { $match: { 'categoryDoc.isDeleted': false, 'categoryDoc.isBlocked': { $ne: true }, 'categoryDoc.isListed': { $ne: false } } },
    { $addFields: { effectivePrice: { $round: [{ $multiply: ['$price', { $subtract: [1, { $divide: [{ $ifNull: ['$discountPercent',0] },100] }] }] },2] } } }
  ];
  const filter = {};
  if (options.q) { const search = { $regex: escapeRegex(options.q), $options: 'i' }; filter.$or = [{name:search},{description:search},{'categoryDoc.name':search}]; }
  if (options.category) filter['categoryDoc._id'] = new (require('mongoose').Types.ObjectId)(options.category);
  if (options.brand) filter.brand = options.brand;
  if (options.skin) filter.skinTypes = { $in: [options.skin,'all'] };
  if (options.priceBand) {
    const band = priceBands.find(([key])=>key===options.priceBand);
    filter.effectivePrice = { $gte: band[2] };
    if(band[3]!==null)filter.effectivePrice.$lt=band[3];
  } else if (options.min || options.max) { filter.effectivePrice={}; if(options.min)filter.effectivePrice.$gte=Number(options.min);if(options.max)filter.effectivePrice.$lte=Number(options.max); }
  if (Object.keys(filter).length) pipeline.push({$match:filter});
  if(options.sort==='popular')pipeline.push(
    {$lookup:{from:'reviews',let:{productId:'$_id'},pipeline:[{$match:{$expr:{$eq:['$product','$$productId']}}},{$group:{_id:null,count:{$sum:1},average:{$avg:'$rating'}}}],as:'ratingSummary'}},
    {$addFields:{reviewCount:{$ifNull:[{$arrayElemAt:['$ratingSummary.count',0]},0]},averageRating:{$ifNull:[{$arrayElemAt:['$ratingSummary.average',0]},0]}}}
  );
  return pipeline;
}
async function listProducts(query) {
  const options = listingOptions(query);
  const pipeline = listingPipeline(options);
  const [counts,categories,brandRows] = await Promise.all([
    Product.aggregate([...pipeline,{$count:'total'}]),
    require('./categoryService').storefrontCategories(),
    Product.aggregate([...listingPipeline(listingOptions({})),{$match:{brand:{$type:'string',$ne:''}}},{$group:{_id:'$brand'}},{$sort:{_id:1}}])
  ]);
  const total=counts[0]?.total || 0, pages=Math.max(1,Math.ceil(total/12)); options.page=Math.min(options.page,pages);
  const rows=await Product.aggregate([...pipeline,{$sort:sorts[options.sort]},{$skip:(options.page-1)*12},{$limit:12},{$project:{images:0}}]).collation({locale:'en',strength:2});
  return { products:rows.map(row=>present({...row,category:row.categoryDoc})),options,total,pages,categories,brands:brandRows.map(row=>row._id) };
}
async function relatedProducts(product) {
  const rows=await Product.find({...visible,category:product.categoryId,_id:{$ne:product._id}}).select(fields).populate('category','name').sort({createdAt:-1,_id:-1}).limit(4).lean();
  const preferred=rows.map(present);
  if(preferred.length>=4)return preferred;
  const used=new Set([String(product._id),...preferred.map(p=>String(p._id))]);
  return [...preferred,...(await getProducts()).filter(p=>!used.has(String(p._id))).slice(0,4-preferred.length)];
}
module.exports={getProducts,getProduct,listProducts,relatedProducts,listingPipeline,present,visible,categoryVisible,price,round};
