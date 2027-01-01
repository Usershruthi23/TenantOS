
const Employee = require("../models/Employee");
const TeamMember = require("../models/TeamMember");
const ProjectAssignment = require("../models/ProjectAssignment");

// CREATE EMPLOYEE
exports.createEmployee = async (req, res, next) => {
  try {
    const {
      firstName,
      lastName,
      email,
      employeeCode,
      phone,
      jobTitle,
      department,
      status,
      dateOfJoining
    } = req.body;

    // Required field validation
    if (!firstName?.trim() || !email?.trim()) {
      return res.status(400).json({
        success: false,
        message: "First name and email are required"
      });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address"
      });
    }

    const employee = await Employee.create({
      organizationId: req.organizationId,
      firstName,
      lastName,
      email: email.trim().toLowerCase(),
      employeeCode,
      phone,
      jobTitle,
      department,
      status,
      dateOfJoining,
      createdBy: req.user?._id
    });

    res.status(201).json({
      success: true,
      data: employee
    });

  } catch (error) {
    next(error);
  }
};


// GET ALL EMPLOYEES WITH SEARCH, FILTER AND PAGINATION
exports.getEmployees = async (req, res, next) => {
  try {
    const {
      search,
      status,
      department,
      page = 1,
      limit = 20
    } = req.query;

    const filter = {
      organizationId: req.organizationId
    };

    if (status) filter.status = status;
    if (department) filter.department = department;

    if (search) {
      const regex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );

      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { employeeCode: regex },
        { jobTitle: regex }
      ];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit),

      Employee.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: employees,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        pages: Math.ceil(total / safeLimit)
      }
    });

  } catch (error) {
    next(error);
  }
};


// GET EMPLOYEE BY ID
exports.getEmployeeById = async (req, res, next) => {
  try {
    const employee = await Employee.findOne({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    res.json({
      success: true,
      data: employee
    });

  } catch (error) {
    next(error);
  }
};


// UPDATE EMPLOYEE
exports.updateEmployee = async (req, res, next) => {
  try {
    const allowed = [
      "employeeCode",
      "firstName",
      "lastName",
      "email",
      "phone",
      "jobTitle",
      "department",
      "status",
      "dateOfJoining"
    ];

    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    // Reject empty updates
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    // First name validation
    if (
      updates.firstName !== undefined &&
      !updates.firstName.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "First name cannot be empty"
      });
    }

    // Email validation
    if (updates.email !== undefined) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(updates.email.trim())) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address"
        });
      }

      updates.email = updates.email.trim().toLowerCase();
    }

    if (updates.firstName !== undefined) {
      updates.firstName = updates.firstName.trim();
    }

    const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId
      },
      {
        $set: updates
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    res.json({
      success: true,
      data: employee
    });

  } catch (error) {
    next(error);
  }
};


// DELETE EMPLOYEE
exports.deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    // Remove associated team and project assignments
    await Promise.all([
      TeamMember.deleteMany({
        organizationId: req.organizationId,
        employee: employee._id
      }),

      ProjectAssignment.deleteMany({
        organizationId: req.organizationId,
        employee: employee._id
      })
    ]);

    res.json({
      success: true,
      message: "Employee and its team/project assignments deleted"
    });

  } catch (error) {
    next(error);
  }
};
