import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import { QuickReply, ScheduledMessage } from '../models/HostMessaging.js';
import { Booking } from '../models/Booking.js';
import { fixtureId } from '../../seed/fixtures.js';
import { maskContact } from '../utils/masking.js';
import { now } from '../utils/clock.js';
import { addDays, zonedDateTimeToUtc } from '@ebd/shared';
export async function seedMessaging() {
  const guestId = fixtureId(1),
    hostId = fixtureId(2),
    instant = now();
  const inquiry = await Conversation.create({
    _id: fixtureId(76001),
    listingId: fixtureId(1004),
    guestId,
    hostId,
  });
  const nile = await Conversation.findOne({ listingId: fixtureId(1001), guestId });
  const desert = await Conversation.findOne({ listingId: fixtureId(1003), guestId });
  for (const conversation of [nile, desert]) {
    const earlier = new Date(instant.getTime() - 120 * 60000);
    await Message.updateMany(
      { conversationId: conversation._id },
      { $set: { createdAt: earlier, updatedAt: earlier } },
      { timestamps: false, overwriteImmutable: true },
    );
  }
  const samples = [
    [
      inquiry,
      guestId,
      'Hi Salma! We are planning a long weekend. Is the terrace private, and is there a quiet place to work?',
      90,
    ],
    [
      inquiry,
      hostId,
      'Hello Nour! Yes, the terrace is just for you. There is a desk beside the window and reliable Wi-Fi. What dates are you considering?',
      75,
    ],
    [
      inquiry,
      guestId,
      maskContact(
        'That sounds lovely. Could you send more details to nour@example.test? We are flexible on dates.',
      ),
      65,
    ],
    [
      nile,
      guestId,
      'We are excited for our trip! Our train arrives around 4 pm. Would that be a good time to meet?',
      40,
    ],
    [
      nile,
      hostId,
      'Of course, Nour. I will meet you at the entrance. There is a wonderful bakery around the corner for your first morning here.',
      25,
    ],
    [
      desert,
      hostId,
      'Thank you for your request! A late afternoon arrival works well. Will you be driving from Cairo?',
      15,
    ],
  ];
  for (const [conversation, senderId, body, minutes] of samples) {
    const at = new Date(instant.getTime() - minutes * 60000);
    await Message.create({
      conversationId: conversation._id,
      senderId,
      kind: 'text',
      body,
      createdAt: at,
      updatedAt: at,
    });
    const toHost = senderId === guestId;
    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: { lastMessageAt: at, lastMessagePreview: body.slice(0, 200) },
        $inc: { ['unread.' + (toHost ? 'host' : 'guest')]: 1 },
      },
    );
    await Notification.create({
      userId: toHost ? hostId : guestId,
      conversationId: conversation._id,
      type: 'new_message',
      title: toHost ? 'New message from Nour' : 'New message from Salma',
      body,
      link: `${toHost ? '/hosting' : ''}/inbox/${conversation._id}`,
      createdAt: at,
      updatedAt: at,
    });
  }
  await Notification.create({
    userId: fixtureId(3),
    type: 'security_alert',
    title: 'Your account is ready',
    body: 'Review your account security before using the admin console.',
    link: '/account/login-security',
  });
  await QuickReply.create([
    {
      _id: fixtureId(77001),
      hostId,
      name: 'A warm welcome',
      body: 'Hello {guestFirstName}! We look forward to welcoming you to {listingTitle} on {checkIn}. Please let me know your arrival time.',
    },
    {
      _id: fixtureId(77002),
      hostId,
      name: 'Arrival reminder',
      body: 'Hello {guestFirstName}, your stay at {listingTitle} starts on {checkIn}. I will meet you at the entrance from 3 pm. Safe travels!',
    },
  ]);
  const booking = await Booking.findById(fixtureId(70001)).lean();
  const checkInLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(booking.checkIn + 'T00:00:00Z'));
  const scheduledFor = zonedDateTimeToUtc(
    addDays(booking.checkIn, -1),
    booking.bookedTerms.checkInFrom,
    booking.bookedTerms.timezone,
  );
  await ScheduledMessage.create({
    _id: fixtureId(78001),
    hostId,
    bookingId: booking._id,
    quickReplyId: fixtureId(77002),
    conversationId: nile._id,
    occurrenceKey: `${booking._id}:${fixtureId(77002)}:${scheduledFor.toISOString()}`,
    name: 'Arrival reminder',
    body: `Hello Nour, your stay at ${booking.bookedTerms.title} starts on ${checkInLabel}. I will meet you at the entrance from 3 pm. Safe travels!`,
    daysBefore: 1,
    scheduledFor,
  });
}
