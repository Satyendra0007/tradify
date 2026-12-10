const mongoose = require('mongoose');
const DemandRequest = require('./demandRequest.model');
const { DEMAND_STATUSES } = require('./demandRequest.model');
const { validateDemandRequest } = require('./demandRequest.validator');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const PUBLIC_DEMAND_STATUSES = ['pending', 'reviewing', 'fulfilled'];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getPagination = (query) => {
  const page = Math.max(parseInt(query.page || 1, 10), 1);
  const limitValue = Math.min(Math.max(parseInt(query.limit || 20, 10), 1), 50);
  const skip = (page - 1) * limitValue;
  return { page, limitValue, skip };
};

// @route   POST /api/demand-requests
// @desc    Submit a new product demand request (authenticated users only)
// @access  Private
const createDemandRequest = async (req, res) => {
  try {
    const errors = validateDemandRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors,
      });
    }

    const demandRequest = await DemandRequest.create({
      createdBy: req.user._id,
      companyId: req.user.companyId || null,
      productName: req.body.productName.trim(),
      productType: req.body.productType.trim(),
      productQuantity: Number(req.body.productQuantity),
      unit: req.body.unit ? String(req.body.unit).trim() : '',
      extraInfo: req.body.extraInfo ? String(req.body.extraInfo).trim() : '',
    });

    return res.status(201).json({
      success: true,
      message: 'Your demand request has been submitted successfully.',
      data: demandRequest,
    });
  } catch (error) {
    console.error('[demandRequest.create]', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// @route   GET /api/demand-requests/public
// @desc    Get open public demand requests (sanitized, no user PII)
// @access  Public
const getPublicDemandRequests = async (req, res) => {
  try {
    const { page, limitValue, skip } = getPagination(req.query);
    const query = {
      status: { $in: PUBLIC_DEMAND_STATUSES },
    };

    if (req.query.status && PUBLIC_DEMAND_STATUSES.includes(req.query.status)) {
      query.status = req.query.status;
    }

    if (req.query.productType && req.query.productType.trim()) {
      query.productType = new RegExp(`^${escapeRegex(req.query.productType.trim())}$`, 'i');
    }

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      query.$or = [
        { productName: regex },
        { productType: regex },
        { extraInfo: regex },
      ];
    }

    const [requests, total, productTypes] = await Promise.all([
      DemandRequest.find(query)
        .select('productName productType productQuantity unit extraInfo status companyId createdAt')
        .populate('companyId', 'name country city')
        .skip(skip)
        .limit(limitValue)
        .sort({ createdAt: -1 })
        .lean(),
      DemandRequest.countDocuments(query),
      DemandRequest.distinct('productType', { status: { $in: PUBLIC_DEMAND_STATUSES } }),
    ]);

    return res.json({
      success: true,
      count: requests.length,
      total,
      totalPages: Math.ceil(total / limitValue) || 1,
      page,
      productTypes: productTypes.filter(Boolean).sort((a, b) => a.localeCompare(b)),
      data: requests,
    });
  } catch (error) {
    console.error('[demandRequest.getPublic]', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// @route   GET /api/demand-requests/my
// @desc    Get demand requests submitted by the logged-in user
// @access  Private
const getMyDemandRequests = async (req, res) => {
  try {
    const { page, limitValue, skip } = getPagination(req.query);
    const query = { createdBy: req.user._id };
    if (req.query.status && DEMAND_STATUSES.includes(req.query.status)) {
      query.status = req.query.status;
    }

    const [requests, total] = await Promise.all([
      DemandRequest.find(query)
        .skip(skip)
        .limit(limitValue)
        .sort({ createdAt: -1 })
        .lean(),
      DemandRequest.countDocuments(query),
    ]);

    return res.json({
      success: true,
      count: requests.length,
      total,
      totalPages: Math.ceil(total / limitValue) || 1,
      page,
      data: requests,
    });
  } catch (error) {
    console.error('[demandRequest.getMine]', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// @route   GET /api/demand-requests
// @desc    List all demand requests (admin only)
// @access  Private (Admin)
const getAllDemandRequests = async (req, res) => {
  try {
    const { page, limitValue, skip } = getPagination(req.query);
    const query = {};
    if (req.query.status && DEMAND_STATUSES.includes(req.query.status)) {
      query.status = req.query.status;
    }

    const [requests, total] = await Promise.all([
      DemandRequest.find(query)
        .populate('createdBy', 'firstName lastName email phone')
        .populate('companyId', 'name country city')
        .skip(skip)
        .limit(limitValue)
        .sort({ createdAt: -1 })
        .lean(),
      DemandRequest.countDocuments(query),
    ]);

    return res.json({
      success: true,
      count: requests.length,
      total,
      totalPages: Math.ceil(total / limitValue) || 1,
      page,
      data: requests,
    });
  } catch (error) {
    console.error('[demandRequest.getAll]', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// @route   PATCH /api/demand-requests/:id/status
// @desc    Update demand request status (admin only)
// @access  Private (Admin)
const updateDemandRequestStatus = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid demand request ID.' });
    }

    const { status } = req.body;
    if (!status || !DEMAND_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${DEMAND_STATUSES.join(', ')}.`,
      });
    }

    const request = await DemandRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Demand request not found.' });
    }

    request.status = status;
    await request.save();

    return res.json({
      success: true,
      message: `Demand request status updated to '${status}'.`,
      data: { _id: request._id, status: request.status },
    });
  } catch (error) {
    console.error('[demandRequest.updateStatus]', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  createDemandRequest,
  getPublicDemandRequests,
  getMyDemandRequests,
  getAllDemandRequests,
  updateDemandRequestStatus,
};
