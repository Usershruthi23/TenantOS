const Employee = require("../models/Employee");
const TeamMember = require("../models/TeamMember");
const ProjectAssignment = require("../models/ProjectAssignment");

exports.createEmployee = async (req, res, next) => {
  try {
    const { firstName, lastName, email, employeeCode, phone, jobTitle, department, status, dateOfJoining } = req.body;
    if (!firstName || !email) {
      return res.status(400).json({ success: false, message: "firstName and email are required" });
    }
    const employee = await Employee.create({
      organizationId: req.organizationId,
      firstName, lastName, email, employeeCode, phone, jobTitle, department, status, dateOfJoining,
      createdBy: req.user?._id
    });
    res.status(201).json({ success: true, data: employee });
  } catch (error) { next(error); }
};

exports.getEmployees = async (req, res, next) => {
  try {
    const { search, status, department, page = 1, limit = 20 } = req.query;
    const filter = { organizationId: req.organizationId };
    if (status) filter.status = status;
    if (department) filter.department = department;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }, { employeeCode: regex }, { jobTitle: regex }];
    }
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const [employees, total] = await Promise.all([
      Employee.find(filter).sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit),
      Employee.countDocuments(filter)
    ]);
    res.json({ success: true, data: employees, pagination: { total, page: safePage, limit: safeLimit, pages: Math.ceil(total / safeLimit) } });
  } catch (error) { next(error); }
};

exports.getEmployeeById = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });
    res.json({ success: true, data: employee });
  } catch (error) { next(error); }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    const allowed = ["employeeCode", "firstName", "lastName", "email", "phone", "jobTitle", "department", "status", "dateOfJoining"];
    const updates = {};
    for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
    const employee = await Employee.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });
    res.json({ success: true, data: employee });
  } catch (error) { next(error); }
};

exports.deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findOneAndDelete({ _id: req.params.id, organizationId: req.organizationId });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });
    await Promise.all([
      TeamMember.deleteMany({ organizationId: req.organizationId, employee: employee._id }),
      ProjectAssignment.deleteMany({ organizationId: req.organizationId, employee: employee._id })
    ]);
    res.json({ success: true, message: "Employee and its team/project assignments deleted" });
  } catch (error) { next(error); }
};
