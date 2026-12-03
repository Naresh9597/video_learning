const { execFile } = require("child_process");
const path = require("path");

const ffprobePath = path.join(
  process.cwd(),
  "bin",
  "ffprobe"
);

function extractMetadata(videoPath) {
  return new Promise((resolve, reject) => {
    execFile(
      ffprobePath,
      [
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        videoPath,
      ],
      (error, stdout, stderr) => {
        if (error) {
          return reject(
            new Error(stderr || error.message)
          );
        }

        try {
          const metadata = JSON.parse(stdout);
          resolve(metadata);
        } catch (parseError) {
          reject(parseError);
        }
      }
    );
  });
}

module.exports = { extractMetadata };