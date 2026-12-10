const Review=require('../models/Review');
async function getReviews(productId, requestedPage) {
  const pageInput=typeof requestedPage==='string'&&/^\d{1,8}$/.test(requestedPage)?Math.max(1,Number(requestedPage)):1;
  const summary=await Review.aggregate([{$match:{product:productId}},{$group:{_id:null,count:{$sum:1},average:{$avg:'$rating'}}}]);
  const count=summary[0]?.count||0,pages=Math.max(1,Math.ceil(count/5)),page=Math.min(pageInput,pages);
  const reviews=await Review.find({product:productId}).populate('user','fullName').sort({createdAt:-1,_id:-1}).skip((page-1)*5).limit(5).lean();
  return {reviews,count,average:summary[0]?.average||0,pages,page};
}
module.exports={getReviews};
