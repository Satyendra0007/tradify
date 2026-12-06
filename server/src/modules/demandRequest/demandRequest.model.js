const mongoose = require('mongoose');

const DEMAND_STATUSES = ['pending', 'reviewing', 'fulfilled', 'closed'];

const demandRequestSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    productType: {
      type: String,
      required: true,
      trim: true,
    },
    productQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unit: {
      type: String,
      trim: true,
      default: '',
    },
    extraInfo: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: DEMAND_STATUSES,
      default: 'pending',
    },
  },
  { timestamps: true }
);

demandRequestSchema.index({ createdBy: 1, createdAt: -1 });
demandRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('DemandRequest', demandRequestSchema);
module.exports.DEMAND_STATUSES = DEMAND_STATUSES;
