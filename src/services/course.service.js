const { randomUUID } = require("crypto");
const courseRepository = require("../repositories/course.repository");

async function createCourse({ instructorId, title, description, price }) {
  const courseId = randomUUID();

  return courseRepository.createCourse({
    id: courseId,
    instructorId,
    title,
    description,
    price,
  });
}

async function getCourseById({ courseId, user }) {
  const course = await courseRepository.findCourseById(courseId);

  if (!course) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }

  const isOwner = course.instructor_id === user.id;

  if (course.status === "DRAFT" && !isOwner) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }

  return course;
}


async function updateCourse(courseId, data) {
//   const course = await courseRepository.findCourseById(courseId);

//   if (!course) {
//     const error = new Error("Course not found");
//     error.statusCode = 404;
//     throw error;
//   }

  return courseRepository.updateCourse(courseId, data);
}

async function deleteCourse(courseId) {
  const deleted = await courseRepository.softDeleteCourse(courseId);

  if (!deleted) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }

  return { message: "Course deleted successfully" };
}


async function publishCourse(courseId) {
  const published = await courseRepository.publishCourse(courseId);

  if (!published) {
    const error = new Error("Course not found or already published");
    error.statusCode = 404;
    throw error;
  }

  return { message: "Course published successfully" };
}

module.exports = {
  createCourse,getCourseById,updateCourse,deleteCourse,publishCourse
};