const mongoose = require("mongoose");
const Team = require("../models/Team");
const TeamMember = require("../models/TeamMember");
const Employee = require("../models/Employee");

exports.createTeam = async (req, res, next) => {
  try {
    const { name, description, leader } = req.body;
    if (!name) return res.status(400).json({ success: false, message: "Team name is required" });
    if (leader) {
      const leaderExists = await Employee.exists({ _id: leader, organizationId: req.organizationId });
      if (!leaderExists) return res.status(400).json({ success: false, message: "Team leader must be an employee of this organization" });
    }
    const team = await Team.create({ organizationId: req.organizationId, name, description, leader, createdBy: req.user?._id });
    if (leader) await TeamMember.create({ organizationId: req.organizationId, team: team._id, employee: leader });
    res.status(201).json({ success: true, data: team });
  } catch (error) { next(error); }
};

exports.getTeams = async (req, res, next) => {
  try {
    const teams = await Team.find({ organizationId: req.organizationId }).sort({ createdAt: -1 }).populate("leader", "firstName lastName email");
    const counts = await TeamMember.aggregate([
      { $match: { organizationId: req.organizationId } },
      { $group: { _id: "$team", memberCount: { $sum: 1 } } }
    ]);
    const countMap = new Map(counts.map(item => [String(item._id), item.memberCount]));
    res.json({ success: true, data: teams.map(team => ({ ...team.toObject(), memberCount: countMap.get(String(team._id)) || 0 })) });
  } catch (error) { next(error); }
};

exports.getTeamById = async (req, res, next) => {
  try {
    const team = await Team.findOne({ _id: req.params.id, organizationId: req.organizationId }).populate("leader", "firstName lastName email");
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    const members = await TeamMember.find({ organizationId: req.organizationId, team: team._id }).populate("employee", "firstName lastName email jobTitle department status");
    res.json({ success: true, data: { ...team.toObject(), members: members.map(item => item.employee) } });
  } catch (error) { next(error); }
};

exports.updateTeam = async (req, res, next) => {
  try {
    const { name, description, leader } = req.body;
    if (leader) {
      const leaderExists = await Employee.exists({ _id: leader, organizationId: req.organizationId });
      if (!leaderExists) return res.status(400).json({ success: false, message: "Team leader must belong to this organization" });
    }
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (leader !== undefined) updates.leader = leader || null;
    const team = await Team.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: updates }, { new: true, runValidators: true }
    );
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    if (leader) {
      await TeamMember.updateOne(
        { organizationId: req.organizationId, team: team._id, employee: leader },
        { $setOnInsert: { organizationId: req.organizationId, team: team._id, employee: leader } },
        { upsert: true }
      );
    }
    res.json({ success: true, data: team });
  } catch (error) { next(error); }
};

exports.deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findOneAndDelete({ _id: req.params.id, organizationId: req.organizationId });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    await TeamMember.deleteMany({ organizationId: req.organizationId, team: team._id });
    res.json({ success: true, message: "Team and its memberships deleted" });
  } catch (error) { next(error); }
};

exports.addTeamMember = async (req, res, next) => {
  try {
    const { employeeId } = req.body;
    if (!mongoose.isValidObjectId(employeeId)) return res.status(400).json({ success: false, message: "Valid employeeId is required" });
    const [team, employee] = await Promise.all([
      Team.exists({ _id: req.params.id, organizationId: req.organizationId }),
      Employee.exists({ _id: employeeId, organizationId: req.organizationId })
    ]);
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found in this organization" });
    const membership = await TeamMember.findOneAndUpdate(
      { organizationId: req.organizationId, team: req.params.id, employee: employeeId },
      { $setOnInsert: { organizationId: req.organizationId, team: req.params.id, employee: employeeId } },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(201).json({ success: true, data: membership });
  } catch (error) { next(error); }
};

exports.removeTeamMember = async (req, res, next) => {
  try {
    const membership = await TeamMember.findOneAndDelete({
      organizationId: req.organizationId, team: req.params.id, employee: req.params.employeeId
    });
    if (!membership) return res.status(404).json({ success: false, message: "Team membership not found" });
    res.json({ success: true, message: "Employee removed from team" });
  } catch (error) { next(error); }
};
