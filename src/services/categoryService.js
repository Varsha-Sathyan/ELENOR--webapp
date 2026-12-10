const Category=require('../models/Category');
const names=['Serums','Cleansers','Toners','Night Creams','Perfumes'];
async function storefrontCategories(){
 const rows=await Category.find({isDeleted:false,isListed:{$ne:false},isBlocked:{$ne:true}}).select('name').lean();
 return rows.sort((a,b)=>{const ai=names.indexOf(a.name),bi=names.indexOf(b.name);return(ai<0?99:ai)-(bi<0?99:bi)||a.name.localeCompare(b.name);});
}
module.exports={names,storefrontCategories};
