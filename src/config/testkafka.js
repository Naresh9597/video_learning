const { producer } = require("./kafka");

async function testKafka() {
  try {
    await producer.connect();

    console.log('Connected to Kafka successfully');

    await producer.send({
      topic: 'video-uploaded',
      messages: [
        {
          key: 'test-video-123',
          value: JSON.stringify({
            event: 'VideoUploaded',
            videoId: 'test-video-123',
            courseId: 'test-course-456',
          }),
        },
      ],
    });

    console.log('Test message published successfully');
  } catch (error) {
    console.error('Kafka connection or publish failed:', error);
  } finally {
    await producer.disconnect();
  }
}

testKafka();