const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    leader: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

teamSchema.index({ organizationId: 1, name: 1 }, { unique: true });
module.exports = mongoose.model("Team", teamSchema);
