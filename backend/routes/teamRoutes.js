const router = require("express").Router();
const controller = require("../controllers/teamController");

router.post("/", controller.createTeam);
router.get("/", controller.getTeams);
router.get("/:id", controller.getTeamById);
router.put("/:id", controller.updateTeam);
router.delete("/:id", controller.deleteTeam);
router.post("/:id/members", controller.addTeamMember);
router.delete("/:id/members/:employeeId", controller.removeTeamMember);

module.exports = router;
