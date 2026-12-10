const Category=require('../models/Category');
const Product=require('../models/Product');
const fs=require('node:fs');
const path=require('node:path');
module.exports=async function seedLegacyCatalog(){
 await Product.updateMany({$or:[{variants:{$exists:false}},{variants:{$size:0}}]},{$set:{variants:require('./variantService').defaultVariants()}});
 await Product.updateMany({demoReviews:{$exists:false}},{$set:{demoReviews:require('./demoReviews').demoReviews()}});
 const definitions=[['Serums','botanical elixir'],['Cleansers',null],['Toners',null],['Night Creams','daily moisture'],['Perfumes','eau de parfum']];
 const categories={};
 for(const [name,oldKey]of definitions){
  const nameKey=name.toLowerCase();let category=await Category.findOne({nameKey});
  const old=oldKey?await Category.findOne({nameKey:oldKey}):null;
  if(!category&&old)category=await Category.findOneAndUpdate({_id:old._id},{$set:{name,nameKey}},{returnDocument:'after'});
  if(!category)category=await Category.create({name,nameKey});
  if(old&&String(old._id)!==String(category._id)){
   await Product.updateMany({category:old._id},{$set:{category:category._id}});
   await Category.updateOne({_id:old._id},{$set:{isDeleted:true,deletedAt:new Date()}});
  }
  categories[name]=category;
 }
 const products=[
  {slug:'radiance-serum',name:'Radiance Serum',category:'Serums',price:2400,description:'A lightweight botanical serum for your daily beauty ritual.',views:['serum-angle','serum-detail']},
  {slug:'restorative-cream',name:'Hydrating Restorative Cream',category:'Night Creams',price:2200,description:'A rich cream with a soft finish for your morning or evening routine.',views:['cream-angle','cream-detail']},
  {slug:'signature-parfum',name:'Signature Parfum',category:'Perfumes',price:3800,description:'A warm fragrance with an amber character, presented in faceted glass.',views:['perfume-angle','perfume-detail']}
 ];
 for(const {views,...item}of products){
  const original='/images/home/'+item.slug+'.jpg';
  const extra=views.map(name=>'/images/catalog/'+name+'.png');
  const ready=extra.every(url=>fs.existsSync(path.join(__dirname,'../public',url)));
  const images=ready?[original,...extra]:[original];
  await Product.updateOne({slug:item.slug},{$setOnInsert:{...item,category:categories[item.category]._id,stock:99,images,imageCount:images.length}},{upsert:true,runValidators:true});
  const current=await Product.findOne({slug:item.slug}).select('+images');
  if(ready&&current?.images.length===1&&current.images[0]===original){
   await Product.updateOne({_id:current._id,updatedAt:current.updatedAt},{$set:{images,imageCount:3}});
  }
 }
};
