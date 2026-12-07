const { randomUUID } = require("crypto");
const courseRepository = require("../repositories/course.repository");
const cacheService = require("./cache.service");

async function createCourse({ instructorId, title, description, price }) {
  const courseId = randomUUID();

  const course = await courseRepository.createCourse({
    id: courseId,
    instructorId,
    title,
    description,
    price,
  });

  await cacheService.invalidateCourseListings();

  return course;
}


async function listPublishedCourses({
  page,
  limit,
  minPrice,
  maxPrice,
  sortBy,
  order,
}) {
  const cacheKey = `courses:published:${JSON.stringify({
    page,
    limit,
    minPrice,
    maxPrice,
    sortBy,
    order,
  })}`;

  // 1. Check Redis first
  const cachedResult = await cacheService.get(cacheKey);

  if (cachedResult !== null) {
    console.log("Course listing: CACHE HIT");
    return cachedResult;
  }

  console.log("Course listing: CACHE MISS");

  // 2. Fetch from MySQL
  const offset = (page - 1) * limit;
  const filters = { minPrice, maxPrice };

  const [courses, totalCourses] = await Promise.all([
    courseRepository.listPublishedCourses({
      limit,
      offset,
      ...filters,
      sortBy,
      order,
    }),
    courseRepository.countPublishedCourses(filters),
  ]);

  const totalPages = Math.ceil(totalCourses / limit);

  const result = {
    courses,
    pagination: {
      page,
      limit,
      totalCourses,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };

  // 3. Store result in Redis for 5 minutes
  await cacheService.set(cacheKey, JSON.stringify(result));

  return result;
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

  const course = await courseRepository.updateCourse(courseId, data);

  if (course) {
    await cacheService.invalidateCourseListings();
  }

  return course;
}

async function deleteCourse(courseId) {
  const deleted = await courseRepository.softDeleteCourse(courseId);

  if (!deleted) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }
  await cacheService.invalidateCourseListings();
  return { message: "Course deleted successfully" };
}


async function publishCourse(courseId) {
  const published = await courseRepository.publishCourse(courseId);

  if (!published) {
    const error = new Error("Course not found or already published");
    error.statusCode = 404;
    throw error;
  }
  await cacheService.invalidateCourseListings();

  return { message: "Course published successfully" };
}

module.exports = {
  createCourse,getCourseById,updateCourse,deleteCourse,publishCourse,listPublishedCourses
};