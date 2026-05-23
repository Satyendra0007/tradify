const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const msgs = await mongoose.connection.collection('messages')
    .find({ attachments: { $exists: true, $not: { $size: 0 } } })
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

  if (!msgs.length) {
    console.log('No messages with attachments found in DB.');
    process.exit(0);
  }

  msgs.forEach((m, i) => {
    console.log(`\n--- Message ${i + 1} (${m._id}) ---`);
    console.log(JSON.stringify(m.attachments, null, 2));
  });
  process.exit(0);
}).catch(e => {
  console.error('DB Error:', e.message);
  process.exit(1);
});
