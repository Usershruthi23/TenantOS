/*
 * Tenant context adapter.
 *
 * INTEGRATION:
 * 1. Member 1 authentication middleware must run before this middleware.
 * 2. Member 2 tenant-resolution middleware must run before this middleware.
 * 3. Those middlewares should set req.user and/or req.tenant.
 *
 * This module deliberately does not trust organizationId from request bodies
 * or query strings.
 *
 * For isolated LOCAL TESTING ONLY, x-organization-id is accepted when
 * NODE_ENV=development and ALLOW_DEV_TENANT_HEADER=true.
 * Disable this option and remove the test header before deployment.
 */
const mongoose = require("mongoose");

function tenantContext(req, res, next) {
  const trustedOrganizationId =
    req.tenant?.organizationId ||
    req.tenant?._id ||
    req.user?.organizationId ||
    req.user?.organization?._id;

  const devHeaderAllowed =
    process.env.NODE_ENV === "development" &&
    process.env.ALLOW_DEV_TENANT_HEADER === "true";

  const organizationId =
    trustedOrganizationId ||
    (devHeaderAllowed ? req.header("x-organization-id") : null);

  if (!organizationId || !mongoose.isValidObjectId(organizationId)) {
    return res.status(401).json({
      success: false,
      message: "Tenant context missing. Sign in through TenantOS or use the local development tenant header."
    });
  }

  req.organizationId = new mongoose.Types.ObjectId(organizationId);
  next();
}

module.exports = tenantContext;
