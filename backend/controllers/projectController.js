
const mongoose = require("mongoose");
const Project = require("../models/Project");
const ProjectAssignment = require("../models/ProjectAssignment");
const Employee = require("../models/Employee");

// CREATE PROJECT
exports.createProject = async (req, res, next) => {
  try {
    const {
      name,
      description,
      status,
      priority,
      startDate,
      dueDate,
      progress
    } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required"
      });
    }

    // Validate project dates
    if (startDate && isNaN(Date.parse(startDate))) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date"
      });
    }

    if (dueDate && isNaN(Date.parse(dueDate))) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date"
      });
    }

    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: "Due date cannot be earlier than start date"
      });
    }

    const project = await Project.create({
      organizationId: req.organizationId,
      name: name.trim(),
      description,
      status,
      priority,
      startDate,
      dueDate,
      progress,
      createdBy: req.user?._id
    });

    res.status(201).json({
      success: true,
      data: project
    });

  } catch (error) {
    next(error);
  }
};


// GET ALL PROJECTS
exports.getProjects = async (req, res, next) => {
  try {
    const filter = {
      organizationId: req.organizationId
    };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.priority) {
      filter.priority = req.query.priority;
    }

    const projects = await Project.find(filter)
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: projects
    });

  } catch (error) {
    next(error);
  }
};


// GET PROJECT BY ID WITH EMPLOYEE ASSIGNMENTS
exports.getProjectById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    const project = await Project.findOne({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    const assignments = await ProjectAssignment.find({
      organizationId: req.organizationId,
      project: project._id
    }).populate(
      "employee",
      "firstName lastName email jobTitle department"
    );

    res.json({
      success: true,
      data: {
        ...project.toObject(),
        assignments: assignments.filter(item => item.employee)
      }
    });

  } catch (error) {
    next(error);
  }
};


// UPDATE PROJECT
exports.updateProject = async (req, res, next) => {
  try {
    const allowed = [
      "name",
      "description",
      "status",
      "priority",
      "startDate",
      "dueDate",
      "progress"
    ];

    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Project name cannot be empty"
        });
      }

      updates.name = updates.name.trim();
    }

    if (
      updates.startDate !== undefined &&
      updates.startDate !== null &&
      isNaN(Date.parse(updates.startDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date"
      });
    }

    if (
      updates.dueDate !== undefined &&
      updates.dueDate !== null &&
      isNaN(Date.parse(updates.dueDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date"
      });
    }

    const existing = await Project.findOne({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    const start = updates.startDate !== undefined
      ? updates.startDate
      : existing.startDate;

    const due = updates.dueDate !== undefined
      ? updates.dueDate
      : existing.dueDate;

    if (start && due && new Date(due) < new Date(start)) {
      return res.status(400).json({
        success: false,
        message: "Due date cannot be earlier than start date"
      });
    }

    Object.assign(existing, updates);

    await existing.save();

    res.json({
      success: true,
      data: existing
    });

  } catch (error) {
    next(error);
  }
};


// DELETE PROJECT
exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    await ProjectAssignment.deleteMany({
      organizationId: req.organizationId,
      project: project._id
    });

    res.json({
      success: true,
      message: "Project and its assignments deleted"
    });

  } catch (error) {
    next(error);
  }
};


// ASSIGN EMPLOYEE TO PROJECT
exports.assignEmployee = async (req, res, next) => {
  try {
    const { employeeId, assignedRole } = req.body;

    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Valid employeeId is required"
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    if (
      assignedRole !== undefined &&
      (typeof assignedRole !== "string" || !assignedRole.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Assigned role cannot be empty"
      });
    }

    const [project, employee] = await Promise.all([
      Project.exists({
        _id: req.params.id,
        organizationId: req.organizationId
      }),

      Employee.exists({
        _id: employeeId,
        organizationId: req.organizationId
      })
    ]);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in this organization"
      });
    }

    const existingAssignment = await ProjectAssignment.findOne({
      organizationId: req.organizationId,
      project: req.params.id,
      employee: employeeId
    });

    if (existingAssignment) {
      if (assignedRole !== undefined) {
        existingAssignment.assignedRole = assignedRole.trim();
        await existingAssignment.save();
      }

      return res.status(200).json({
        success: true,
        message: "Employee is already assigned to this project",
        data: existingAssignment
      });
    }

    const assignment = await ProjectAssignment.create({
      organizationId: req.organizationId,
      project: req.params.id,
      employee: employeeId,
      assignedRole: assignedRole?.trim() || "Member"
    });

    res.status(201).json({
      success: true,
      data: assignment
    });

  } catch (error) {
    next(error);
  }
};


// REMOVE EMPLOYEE FROM PROJECT
exports.removeAssignment = async (req, res, next) => {
  try {
    const { id, employeeId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(employeeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project or employee ID"
      });
    }

    const assignment = await ProjectAssignment.findOneAndDelete({
      organizationId: req.organizationId,
      project: id,
      employee: employeeId
    });

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Project assignment not found"
      });
    }

    res.json({
      success: true,
      message: "Employee removed from project"
    });

  } catch (error) {
    next(error);
  }
};
