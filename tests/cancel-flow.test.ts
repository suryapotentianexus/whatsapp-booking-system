import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BookingService } from '../src/services/bookingService';
import { BookingStatus, ServiceType } from '../src/types';
import { snapshotDataFiles, restoreDataFiles, resetDataFiles } from './helpers/dataIsolation';

before(() => {
  snapshotDataFiles();
});

beforeEach(() => {
  resetDataFiles();
});

after(() => {
  restoreDataFiles();
});

test('cancel flow: cancels latest confirmed booking for phone', () => {
  const phone = '15550000021';

  BookingService.createBooking({
    id: 'old-booking',
    service: ServiceType.OIL_CHANGE,
    date: '2026-05-01',
    time: '10:00',
    customerPhone: phone,
    status: BookingStatus.CONFIRMED,
    createdAt: new Date('2026-01-01T10:00:00.000Z')
  });

  BookingService.createBooking({
    id: 'new-booking',
    service: ServiceType.TYRE_REPLACEMENT,
    date: '2026-05-02',
    time: '11:00',
    customerPhone: phone,
    status: BookingStatus.CONFIRMED,
    createdAt: new Date('2026-01-01T11:00:00.000Z')
  });

  const cancelled = BookingService.cancelBooking(phone);
  assert.equal(cancelled, true);

  const bookings = BookingService.getBookings().filter(b => b.customerPhone === phone);
  const old = bookings.find(b => b.id === 'old-booking');
  const latest = bookings.find(b => b.id === 'new-booking');

  assert.equal(old?.status, BookingStatus.CONFIRMED);
  assert.equal(latest?.status, BookingStatus.CANCELLED);
});

test('cancel flow: cancels reminded booking first when present', () => {
  const phone = '15550000022';

  BookingService.createBooking({
    id: 'new-unreminded',
    service: ServiceType.OIL_CHANGE,
    date: '2026-05-03',
    time: '09:00',
    customerPhone: phone,
    status: BookingStatus.CONFIRMED,
    createdAt: new Date('2026-01-01T12:00:00.000Z')
  });

  BookingService.createBooking({
    id: 'reminded-target',
    service: ServiceType.BRAKE_CHECK,
    date: '2026-05-04',
    time: '12:00',
    customerPhone: phone,
    status: BookingStatus.CONFIRMED,
    reminderSent: true,
    createdAt: new Date('2026-01-01T11:00:00.000Z')
  });

  const cancelled = BookingService.cancelBooking(phone);
  assert.equal(cancelled, true);

  const bookings = BookingService.getBookings().filter(b => b.customerPhone === phone);
  const reminded = bookings.find(b => b.id === 'reminded-target');
  const newer = bookings.find(b => b.id === 'new-unreminded');

  assert.equal(reminded?.status, BookingStatus.CANCELLED);
  assert.equal(newer?.status, BookingStatus.CONFIRMED);
});

