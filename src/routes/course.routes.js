const express = require("express");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/authorize.middleware");
const { authorizeCourseOwner } = require("../middlewares/authorize-course-owner.middleware.js");
const  courseController  = require("../controllers/course.controller.js");
const  videoController  = require("../controllers/videos.controller.js");
const router = express.Router();

router.post("/",authenticate,authorize("INSTRUCTOR"),courseController.createCourse);
router.get("/",authenticate,authorize("INSTRUCTOR","STUDENT"),courseController.listPublishedCourses);
router.get("/:courseId",authenticate,courseController.getCourseById);
router.patch("/:courseId",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,courseController.updateCourse);
router.delete("/:courseId",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,courseController.deleteCourse);
router.patch("/:courseId/publish",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,courseController.publishCourse);


//related to videos 
router.post("/:courseId/videos",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,videoController.createVideo);
router.post("/:courseId/videos/:videoId/upload-url",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,videoController.generateUploadUrl);
router.post("/:courseId/videos/:videoId/complete",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,videoController.completeUpload);
router.post("/:courseId/videos/:videoId/download-url",authenticate,authorize("INSTRUCTOR"),authorizeCourseOwner,videoController.generateDownloadUrl);






router.post(
  "/",
  authenticate,
  authorize("STUDENT"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Instructor access granted",
    });
  }
);

module.exports = router;