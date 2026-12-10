const express = require('express');
const rateLimit = require('express-rate-limit');
const { protect, authorize } = require('../../middleware/auth.middleware');
const {
  createDemandRequest,
  getPublicDemandRequests,
  getMyDemandRequests,
  getAllDemandRequests,
  updateDemandRequestStatus,
} = require('./demandRequest.controller');

const router = express.Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

router.get('/public', getPublicDemandRequests);
router.post('/', protect, submitLimiter, createDemandRequest);
router.get('/my', protect, getMyDemandRequests);
router.get('/', protect, authorize('admin'), getAllDemandRequests);
router.patch('/:id/status', protect, authorize('admin'), updateDemandRequestStatus);

module.exports = router;
