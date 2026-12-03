
const { spawn } = require("child_process");
const path = require("path");

const ffmpegPath = path.join(__dirname, "../../bin/ffmpeg");

function generateThumbnail(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(ffmpegPath, [
      "-ss", "1",
      "-i", inputPath,
      "-frames:v", "1",
      "-vf", "scale=640:-1",
      "-q:v", "2",
      "-y",
      outputPath,
    ]);

    let errorOutput = "";

    ffmpeg.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });

    ffmpeg.on("error", reject);

    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error(`Thumbnail generation failed: ${errorOutput}`));
      }
    });
  });
}

module.exports = { generateThumbnail };
