const mongoose = require("mongoose");

const teamMemberSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    addedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

teamMemberSchema.index({ organizationId: 1, team: 1, employee: 1 }, { unique: true });
module.exports = mongoose.model("TeamMember", teamMemberSchema);
