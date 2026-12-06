/**
 * Validate incoming payload for creating a demand request.
 * Returns an array of human-readable error messages (empty when valid).
 */
function validateDemandRequest(body) {
  const errors = [];

  if (!body || typeof body !== 'object') {
    return ['Request body is required.'];
  }

  const productName = typeof body.productName === 'string' ? body.productName.trim() : '';
  const productType = typeof body.productType === 'string' ? body.productType.trim() : '';
  const quantity = Number(body.productQuantity);
  const unit = body.unit == null ? '' : String(body.unit).trim();
  const extraInfo = body.extraInfo == null ? '' : String(body.extraInfo).trim();

  if (!productName) {
    errors.push('Product name is required.');
  } else if (productName.length > 200) {
    errors.push('Product name must be 200 characters or fewer.');
  }

  if (!productType) {
    errors.push('Product type is required.');
  } else if (productType.length > 120) {
    errors.push('Product type must be 120 characters or fewer.');
  }

  if (body.productQuantity === undefined || body.productQuantity === null || String(body.productQuantity).trim() === '') {
    errors.push('Product quantity is required.');
  } else if (!Number.isFinite(quantity) || quantity <= 0) {
    errors.push('Product quantity must be a positive number.');
  }

  if (unit.length > 40) {
    errors.push('Unit must be 40 characters or fewer.');
  }

  if (extraInfo.length > 2000) {
    errors.push('Extra info must be 2000 characters or fewer.');
  }

  return errors;
}

module.exports = { validateDemandRequest };
