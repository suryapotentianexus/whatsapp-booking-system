import * as fs from 'fs';
import * as path from 'path';

const BOOKINGS_PATH = path.join(process.cwd(), 'data', 'bookings.json');
const CONVERSATIONS_PATH = path.join(process.cwd(), 'data', 'conversations.json');

let bookingsSnapshot = '';
let conversationsSnapshot = '';

export function snapshotDataFiles(): void {
  bookingsSnapshot = fs.readFileSync(BOOKINGS_PATH, 'utf-8');
  conversationsSnapshot = fs.readFileSync(CONVERSATIONS_PATH, 'utf-8');
}

export function restoreDataFiles(): void {
  fs.writeFileSync(BOOKINGS_PATH, bookingsSnapshot, 'utf-8');
  fs.writeFileSync(CONVERSATIONS_PATH, conversationsSnapshot, 'utf-8');
}

export function resetDataFiles(): void {
  restoreDataFiles();
}

