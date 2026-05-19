import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { MessageHandler } from '../src/logic/messageHandler';
import { BookingService } from '../src/services/bookingService';
import { BookingStatus, ServiceType } from '../src/types';
import { snapshotDataFiles, restoreDataFiles, resetDataFiles } from './helpers/dataIsolation';
import { BusinessRules } from '../src/services/businessRules';

before(() => {
  snapshotDataFiles();
});

beforeEach(() => {
  resetDataFiles();
});

after(() => {
  restoreDataFiles();
});

test('booking flow happy path: hi -> service -> date -> time -> confirm', () => {
  const phone = '15550000011';
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${(tomorrow.getMonth() + 1).toString().padStart(2, '0')}-${tomorrow.getDate().toString().padStart(2, '0')}`;

  const r1 = MessageHandler.handleMessage(phone, 'hi');
  assert.match(r1, /What service do you need/i);

  const r2 = MessageHandler.handleMessage(phone, '1');
  assert.match(r2, /When would you like to book/i);

  const r3 = MessageHandler.handleMessage(phone, 'tomorrow');
  assert.match(r3, /Available time slots/i);

  const r4 = MessageHandler.handleMessage(phone, '10:00');
  assert.match(r4, /Please confirm your booking/i);

  const r5 = MessageHandler.handleMessage(phone, 'yes');
  assert.match(r5, /appointment is confirmed/i);

  const created = BookingService.getBookings().find(
    b => b.customerPhone === phone && b.date === tomorrowStr && b.time === '10:00' && b.status === BookingStatus.CONFIRMED
  );
  assert.ok(created);
  assert.equal(created!.service, ServiceType.OIL_CHANGE);
});

test('validation: reject past/invalid historical slot input', () => {
  const now = new Date();
  const today = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
  const result = BusinessRules.isValidSlot(today, '00:00', []);
  assert.equal(result.valid, false);
  assert.ok(result.reason === 'PAST_TIME' || result.reason === 'OUTSIDE_WORKING_HOURS');
});

test('validation: reject invalid time outside working hours', () => {
  const phone = '15550000012';

  MessageHandler.handleMessage(phone, 'hi');
  MessageHandler.handleMessage(phone, '1');
  MessageHandler.handleMessage(phone, 'tomorrow');
  const response = MessageHandler.handleMessage(phone, '20:00');

  assert.match(response, /outside our working hours/i);
});

test('validation: reject double booking', () => {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${(tomorrow.getMonth() + 1).toString().padStart(2, '0')}-${tomorrow.getDate().toString().padStart(2, '0')}`;

  BookingService.createBooking({
    id: 'existing-double-booking',
    service: ServiceType.OIL_CHANGE,
    date: tomorrowStr,
    time: '10:00',
    customerPhone: '15551111111',
    status: BookingStatus.CONFIRMED,
    createdAt: new Date()
  });

  const phone = '15550000013';
  MessageHandler.handleMessage(phone, 'hi');
  MessageHandler.handleMessage(phone, '1');
  MessageHandler.handleMessage(phone, 'tomorrow');
  const response = MessageHandler.handleMessage(phone, '10:00');

  assert.match(response, /already booked/i);
});
