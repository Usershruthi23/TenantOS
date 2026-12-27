const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    employeeCode: { type: String, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true, default: "" },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    jobTitle: { type: String, trim: true },
    department: { type: String, trim: true },
    status: { type: String, enum: ["active", "inactive", "on-leave"], default: "active" },
    dateOfJoining: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

employeeSchema.index({ organizationId: 1, email: 1 }, { unique: true });
employeeSchema.index({ organizationId: 1, employeeCode: 1 }, {
  unique: true,
  partialFilterExpression: { employeeCode: { $type: "string" } }
});

module.exports = mongoose.model("Employee", employeeSchema);
