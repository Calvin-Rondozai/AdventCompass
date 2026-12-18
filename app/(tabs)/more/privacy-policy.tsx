import React from 'react';

import { PRIVACY_URL } from '@/constants/legal';
import { HostedLegalPage, LegalSection } from '@/components/legal/HostedLegalPage';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Overview',
    paragraphs: [
      'AdventCompass is designed to work as a personal Bible study companion without requiring an account or sending your activity to a server. This policy explains what information the app handles, why, and where it stays.',
    ],
  },
  {
    heading: 'Information Stored On Your Device',
    paragraphs: [
      'Bookmarks, highlights, notes, prayer journal entries, reading-plan progress, hymn favorites, water and exercise logs, and app preferences (such as theme and translation choice) are all saved in a local database on your device.',
      'None of this content is uploaded to us or to any third party. Uninstalling the app, or clearing its data, permanently deletes it — we have no copy and cannot recover it for you.',
    ],
  },
  {
    heading: 'Sabbath Greeting',
    paragraphs: [
      'The Friday and Saturday Sabbath greeting uses your phone’s local date and time only. AdventCompass does not request or use your location.',
    ],
  },
  {
    heading: 'On-Device AI Assistant',
    paragraphs: [
      'The AI Bible Assistant runs a language model directly on your device. Questions you ask it, and the answers it gives, are processed locally and are not sent to us or to any AI provider over the network.',
      'The first time you use this feature, the app downloads the model file itself from Hugging Face’s public model hosting so it can run offline afterward. That one-time download exposes your device’s network address to Hugging Face the way any file download would, but no content of your questions is involved.',
    ],
  },
  {
    heading: 'Downloaded Study Content',
    paragraphs: [
      'Some content — Sabbath School lesson quarters, PDF lesson sets — is fetched on demand from the public sources that publish it, only when you choose to download it. These requests do not include any personal or usage data beyond what is needed to fetch the file.',
    ],
  },
  {
    heading: 'Notifications',
    paragraphs: [
      'Reminder notifications (water, prayer, Bible reading, Sabbath, etc.) are scheduled and delivered entirely on your device using the operating system’s local notification system. They are not push notifications from a remote server, and no data about your reminders leaves your device.',
    ],
  },
  {
    heading: 'Children’s Privacy',
    paragraphs: [
      'AdventCompass does not knowingly collect personal information from anyone, including children, because it does not collect personal information from its users at all — everything described above stays on the device.',
    ],
  },
  {
    heading: 'Changes to This Policy',
    paragraphs: [
      'If this policy changes, the updated version will be published on this page and in the app with a new “last updated” date.',
    ],
  },
  {
    heading: 'Contact Us',
    paragraphs: ['Questions about this policy can be sent to the email below.'],
  },
];

export default function PrivacyPolicyScreen() {
  return <HostedLegalPage url={PRIVACY_URL} sections={SECTIONS} />;
}
