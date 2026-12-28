const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["planned", "in-progress", "on-hold", "completed", "cancelled"], default: "planned" },
    priority: { type: String, enum: ["low", "medium", "high", "urgent"], default: "medium" },
    startDate: { type: Date },
    dueDate: { type: Date },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

projectSchema.index({ organizationId: 1, name: 1 }, { unique: true });
module.exports = mongoose.model("Project", projectSchema);
