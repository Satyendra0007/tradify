const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  
  // Find two users from different companies (buyer and supplier)
  const users = await mongoose.connection.collection('users').find({}).limit(5).toArray();
  if (users.length < 2) {
    console.log("Need at least 2 users to test.");
    process.exit(1);
  }

  const buyer = users[0];
  const supplier = users.find(u => String(u.companyId) !== String(buyer.companyId)) || users[1];

  console.log(`Buyer: ${buyer.email} (${buyer._id}), Company: ${buyer.companyId}`);
  console.log(`Supplier: ${supplier.email} (${supplier._id}), Company: ${supplier.companyId}`);

  // Find a deal or create one
  let deal = await mongoose.connection.collection('deals').findOne({});
  
  if (deal) {
    await mongoose.connection.collection('deals').updateOne(
      { _id: deal._id },
      { $set: { 
          buyerUserId: buyer._id,
          buyerCompanyId: buyer.companyId,
          supplierUserId: supplier._id, 
          supplierCompanyId: supplier.companyId 
      } }
    );
    console.log(`Updated Deal ${deal._id} with Buyer: ${buyer._id} and Supplier: ${supplier._id}`);
  }

  process.exit(0);
}
run();
