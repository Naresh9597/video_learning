// const path = require("path");
// const { extractMetadata } = require("../services/videoMetadata.service");

// async function main() {
//   const videoPath = path.join(
//     process.cwd(),
//     "test-video.mp4"
//   );

//   const metadata = await extractMetadata(videoPath);

//   const videoStream = metadata.streams.find(
//     (stream) => stream.codec_type === "video"
//   );

//   console.log({
//     duration: metadata.format.duration,
//     width: videoStream.width,
//     height: videoStream.height,
//     codec: videoStream.codec_name,
//   });
// }

// main().catch(console.error);



//testing validation
// const path = require("path");

// const { extractMetadata } = require("../services/videoMetadata.service");
// const { validateVideo } = require("../services/videoValidation.service");

// async function main() {
//   const videoPath = path.join(process.cwd(), "test-video.mp4");

//   const metadata = await extractMetadata(videoPath);

//   const result = validateVideo(metadata);

//   console.log("Video validation successful:");
//   console.log(result);
// }

// main().catch((error) => {
//   console.error("Video validation failed:", error.message);
// });



//testing transcoding after validation

// const path = require("path");

// const { transcodeVideo } = require("../services/videoTranscoding.service");

// async function main() {
//   const inputPath = path.join(
//     process.cwd(),
//     "test-video.mp4"
//   );

//   const outputPath = path.join(
//     process.cwd(),
//     "test-video-transcoded.mp4"
//   );

//   const result = await transcodeVideo(
//     inputPath,
//     outputPath
//   );

//   console.log("Transcoding successful:");
//   console.log(result);
// }

// main().catch((error) => {
//   console.error("Transcoding failed:", error.message);
// });



//thumbnail generation testing code

const path = require("path");

const {
  generateThumbnail,
} = require("../services/videoThumbnail.service");

async function main() {
  const inputPath = path.join(
    process.cwd(),
    "test-video-transcoded.mp4"
  );

  const outputPath = path.join(
    process.cwd(),
    "test-thumbnail.jpg"
  );

  const result = await generateThumbnail(
    inputPath,
    outputPath
  );

  console.log("Thumbnail generated successfully:");
  console.log(result);
}

main().catch((error) => {
  console.error("Thumbnail generation failed:", error.message);
});
