
require('dotenv').config();
const { producer } = require('./kafka');

const {
  publishPendingEvents,
} = require('../services/outboxPublisher.service');

const pool = require('./database');

async function testPublisher() {
  try {
    await producer.connect();

    console.log('Outbox Publisher started');

    await publishPendingEvents();

    console.log('Outbox Publisher completed');
  } catch (error) {
    console.error('Outbox Publisher failed:', error);
  } finally {
    await producer.disconnect();
    await pool.end();
  }
}

testPublisher();
