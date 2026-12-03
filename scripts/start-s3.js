const path = require('node:path');
const S3rver = require('@20minutes/s3rver');

const s3 = new S3rver({
  address: 'localhost',
  port: 4568,
  directory: path.resolve(__dirname, '../storage/s3'),
  silent: false,
  vhostBuckets: false,
  configureBuckets: [
    {
      name: 'video-platform',
    },
  ],
});

s3.run()
  .then(({ address, port }) => {
    console.log(`Local S3 server running at http://${address}:${port}`);
    console.log('Bucket: video-platform');
  })
  .catch((error) => {
    console.error('Failed to start local S3 server:', error);
    process.exit(1);
  });
