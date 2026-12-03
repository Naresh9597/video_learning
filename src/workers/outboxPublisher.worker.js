require('dotenv').config();

const { producer } = require('../config/kafka');
const pool = require('../config/database');

const {
  publishPendingEvents,
} = require('../services/outboxPublisher.service');

let stopping = false;

async function startPublisher() {
  await producer.connect();

  console.log('Outbox Publisher worker started');

  while (!stopping) {
    try {
        console.log('publisher event calling');
      await publishPendingEvents();
    } catch (error) {
      console.error('Publisher error:', error.message);
    }

    // Poll every 1 second
    if (!stopping) {
      await new Promise((resolve) =>
        setTimeout(resolve, 10000)
      );
    }
  }

  await producer.disconnect();
  await pool.end();

  console.log('Outbox Publisher worker stopped');
}

process.on('SIGINT', () => {
  stopping = true;
});

process.on('SIGTERM', () => {
  stopping = true;
});

startPublisher().catch((error) => {
  console.error('Failed to start publisher:', error);
  process.exitCode = 1;
});