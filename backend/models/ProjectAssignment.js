const mongoose = require("mongoose");

const projectAssignmentSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    assignedRole: { type: String, trim: true, default: "Member" },
    assignedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

projectAssignmentSchema.index({ organizationId: 1, project: 1, employee: 1 }, { unique: true });
module.exports = mongoose.model("ProjectAssignment", projectAssignmentSchema);
