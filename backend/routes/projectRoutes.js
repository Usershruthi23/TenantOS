const router = require("express").Router();
const controller = require("../controllers/projectController");

router.post("/", controller.createProject);
router.get("/", controller.getProjects);
router.get("/:id", controller.getProjectById);
router.put("/:id", controller.updateProject);
router.delete("/:id", controller.deleteProject);
router.post("/:id/assignments", controller.assignEmployee);
router.delete("/:id/assignments/:employeeId", controller.removeAssignment);

module.exports = router;
