
const mongoose = require("mongoose");
const Team = require("../models/Team");
const TeamMember = require("../models/TeamMember");
const Employee = require("../models/Employee");

// CREATE TEAM
exports.createTeam = async (req, res, next) => {
  try {
    const { name, description, leader } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Team name is required"
      });
    }

    if (leader && !mongoose.isValidObjectId(leader)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team leader ID"
      });
    }

    if (leader) {
      const leaderExists = await Employee.exists({
        _id: leader,
        organizationId: req.organizationId
      });

      if (!leaderExists) {
        return res.status(400).json({
          success: false,
          message: "Team leader must be an employee of this organization"
        });
      }
    }

    const team = await Team.create({
      organizationId: req.organizationId,
      name: name.trim(),
      description,
      leader: leader || null,
      createdBy: req.user?._id
    });

    if (leader) {
      await TeamMember.create({
        organizationId: req.organizationId,
        team: team._id,
        employee: leader
      });
    }

    res.status(201).json({
      success: true,
      data: team
    });

  } catch (error) {
    next(error);
  }
};


// GET ALL TEAMS WITH MEMBER COUNT
exports.getTeams = async (req, res, next) => {
  try {
    const teams = await Team.find({
      organizationId: req.organizationId
    })
      .sort({ createdAt: -1 })
      .populate("leader", "firstName lastName email");

    const counts = await TeamMember.aggregate([
      {
        $match: {
          organizationId: req.organizationId
        }
      },
      {
        $group: {
          _id: "$team",
          memberCount: { $sum: 1 }
        }
      }
    ]);

    const countMap = new Map(
      counts.map(item => [
        String(item._id),
        item.memberCount
      ])
    );

    res.json({
      success: true,
      data: teams.map(team => ({
        ...team.toObject(),
        memberCount: countMap.get(String(team._id)) || 0
      }))
    });

  } catch (error) {
    next(error);
  }
};


// GET TEAM BY ID WITH MEMBERS
exports.getTeamById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team ID"
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      organizationId: req.organizationId
    }).populate("leader", "firstName lastName email");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found"
      });
    }

    const members = await TeamMember.find({
      organizationId: req.organizationId,
      team: team._id
    }).populate(
      "employee",
      "firstName lastName email jobTitle department status"
    );

    res.json({
      success: true,
      data: {
        ...team.toObject(),
        members: members
          .map(item => item.employee)
          .filter(Boolean)
      }
    });

  } catch (error) {
    next(error);
  }
};


// UPDATE TEAM
exports.updateTeam = async (req, res, next) => {
  try {
    const { name, description, leader } = req.body;

    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Team name cannot be empty"
        });
      }

      updates.name = name.trim();
    }

    if (description !== undefined) {
      updates.description = description;
    }

    if (leader !== undefined) {
      if (leader && !mongoose.isValidObjectId(leader)) {
        return res.status(400).json({
          success: false,
          message: "Invalid team leader ID"
        });
      }

      if (leader) {
        const leaderExists = await Employee.exists({
          _id: leader,
          organizationId: req.organizationId
        });

        if (!leaderExists) {
          return res.status(400).json({
            success: false,
            message: "Team leader must belong to this organization"
          });
        }
      }

      updates.leader = leader || null;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const team = await Team.findOneAndUpdate(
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

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found"
      });
    }

    // Add new leader to team membership
    if (leader) {
      await TeamMember.updateOne(
        {
          organizationId: req.organizationId,
          team: team._id,
          employee: leader
        },
        {
          $setOnInsert: {
            organizationId: req.organizationId,
            team: team._id,
            employee: leader
          }
        },
        { upsert: true }
      );
    }

    res.json({
      success: true,
      data: team
    });

  } catch (error) {
    next(error);
  }
};


// DELETE TEAM
exports.deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.organizationId
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found"
      });
    }

    await TeamMember.deleteMany({
      organizationId: req.organizationId,
      team: team._id
    });

    res.json({
      success: true,
      message: "Team and its memberships deleted"
    });

  } catch (error) {
    next(error);
  }
};


// ADD TEAM MEMBER
exports.addTeamMember = async (req, res, next) => {
  try {
    const { employeeId } = req.body;

    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Valid employeeId is required"
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid team ID"
      });
    }

    const [team, employee] = await Promise.all([
      Team.exists({
        _id: req.params.id,
        organizationId: req.organizationId
      }),

      Employee.exists({
        _id: employeeId,
        organizationId: req.organizationId
      })
    ]);

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found"
      });
    }

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in this organization"
      });
    }

    const existingMembership = await TeamMember.findOne({
      organizationId: req.organizationId,
      team: req.params.id,
      employee: employeeId
    });

    if (existingMembership) {
      return res.status(200).json({
        success: true,
        message: "Employee is already a member of this team",
        data: existingMembership
      });
    }

    const membership = await TeamMember.create({
      organizationId: req.organizationId,
      team: req.params.id,
      employee: employeeId
    });

    res.status(201).json({
      success: true,
      data: membership
    });

  } catch (error) {
    next(error);
  }
};


// REMOVE TEAM MEMBER
exports.removeTeamMember = async (req, res, next) => {
  try {
    const { id, employeeId } = req.params;

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(employeeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid team or employee ID"
      });
    }

    const membership = await TeamMember.findOneAndDelete({
      organizationId: req.organizationId,
      team: id,
      employee: employeeId
    });

    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Team membership not found"
      });
    }

    res.json({
      success: true,
      message: "Employee removed from team"
    });

  } catch (error) {
    next(error);
  }
};
