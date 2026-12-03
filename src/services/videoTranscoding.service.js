
const { spawn } = require("child_process");
const path = require("path");

const ffmpegPath = path.join(
  __dirname,
  "../../bin/ffmpeg"
);

function transcodeVideo(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(ffmpegPath, [
      "-i", inputPath,
      "-c:v", "libx264",
      "-c:a", "aac",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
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
        reject(
          new Error(`FFmpeg failed: ${errorOutput}`)
        );
      }
    });
  });
}

module.exports = { transcodeVideo };
