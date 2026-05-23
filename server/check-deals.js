const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const deals = await mongoose.connection.collection('deals').find({}).limit(5).toArray();
  for (const deal of deals) {
    console.log(`Deal: ${deal._id}, buyerUserId: ${deal.buyerUserId}, supplierUserId: ${deal.supplierUserId}, shippingAgentId: ${deal.shippingAgentId}`);
  }
  process.exit(0);
}
run();
