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

async function listPublishedCourses(req, res, next) {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    const minPrice =
      req.query.minPrice !== undefined
        ? Number(req.query.minPrice)
        : undefined;

    const maxPrice =
      req.query.maxPrice !== undefined
        ? Number(req.query.maxPrice)
        : undefined;

    const sortBy = req.query.sortBy ?? "created_at";
    const order = req.query.order ?? "desc";

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        message: "Invalid pagination parameters",
      });
    }

    if (
      (minPrice !== undefined &&
        (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined &&
        (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
      (minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice)
    ) {
      return res.status(400).json({
        message: "Invalid price filter parameters",
      });
    }

    if (!["price", "created_at"].includes(sortBy)) {
      return res.status(400).json({
        message: "Invalid sortBy parameter",
      });
    }

    if (!["asc", "desc"].includes(order)) {
      return res.status(400).json({
        message: "Invalid order parameter",
      });
    }

    const result = await courseService.listPublishedCourses({
      page,
      limit,
      minPrice,
      maxPrice,
      sortBy,
      order,
    });

    res.status(200).json({
      message: "Courses fetched successfully",
      data: result.courses,
      pagination: result.pagination,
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
  createCourse,getCourseById,updateCourse,deleteCourse,publishCourse,listPublishedCourses
};