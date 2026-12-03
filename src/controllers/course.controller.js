const courseService = require("../services/course.service");

async function createCourse(req, res, next) {
  try {
    const course = await courseService.createCourse({
      instructorId: req.user.id,
      title: req.body.title,
      description: req.body.description,
      price: req.body.price,
    });

    res.status(201).json({
      message: "Course created successfully",
      course,
    });
  } catch (error) {
    next(error);
  }
}

async function getCourseById(req, res, next) {
  try {
    const course = await courseService.getCourseById({
      courseId: req.params.courseId,
      user: req.user,
    });

    res.status(200).json({ course });
  } catch (error) {
    next(error);
  }
}


async function updateCourse(req, res, next) {
  try {
    const course = await courseService.updateCourse(
      req.params.courseId,
      req.body
    );
    res.status(200).json({ course });
  } catch (error) {
    next(error);
  }
}

async function deleteCourse(req, res, next) {
    try{
    const result = await courseService.deleteCourse(req.params.courseId);
    res.status(200).json({result});
    }
    catch(error)
    {
        next(error);
    }


}


async function publishCourse(req, res, next) {
    try{
    const result = await courseService.publishCourse(req.params.courseId);
    res.status(200).json({result});
    }
    catch(error)
    {
        next(error);
    }


}


module.exports = {
  createCourse,getCourseById,updateCourse,deleteCourse,publishCourse
};