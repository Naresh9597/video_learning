const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'video-learning-platform',
  brokers: ['localhost:9092'],
});

const producer = kafka.producer();

module.exports = {
  kafka,
  producer,
};