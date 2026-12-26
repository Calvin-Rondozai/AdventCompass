import React from 'react';

import { PRIVACY_URL } from '@/constants/legal';
import { HostedLegalPage, LegalSection } from '@/components/legal/HostedLegalPage';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Overview',
    paragraphs: [
      'AdventCompass is a personal Bible study companion. You do not need an account. Most of what you do in the app stays on your device. This policy explains what is stored locally, what leaves the device when you choose optional online features, and how to reach us.',
    ],
  },
  {
    heading: 'Information Stored On Your Device',
    paragraphs: [
      'Bookmarks, highlights, notes, prayer journal entries, reading-plan progress, hymn favorites, water and exercise logs, Bible Scroll likes and saves, study-time and progress stats, widgets you add to the home screen, and app preferences (theme, font size, translation) are saved in a local database on your device.',
      'None of this content is uploaded to us. Uninstalling the app or clearing its data permanently deletes it. We have no copy and cannot recover it for you.',
    ],
  },
  {
    heading: 'Sabbath Greeting',
    paragraphs: [
      'The Friday and Saturday Sabbath greeting uses your phone’s local date and time only. AdventCompass does not request or use your location.',
    ],
  },
  {
    heading: 'AI Bible Assistant',
    paragraphs: [
      'The assistant can run in two ways, which you choose in the app.',
      'Offline. A language model runs on your device. Questions and answers stay local and are not sent to us or to an AI provider. The first time you use this mode, the app may download the model file from Hugging Face’s public hosting so it can run afterward without that download. That request exposes your device’s network address to Hugging Face the way any file download would; your questions are not included.',
      'Online. If you switch the assistant to online mode, the text of your question and the conversation needed to answer it are sent to Groq’s API so a cloud model can reply. Groq processes that request under its own terms and privacy policy. Do not enter information you would not want sent over the internet. We do not operate Groq’s servers and we do not receive a copy of your chats from Groq.',
    ],
  },
  {
    heading: 'Downloaded Study Content',
    paragraphs: [
      'Sabbath School lesson quarters, PDF lesson sets, extra Bible translations, Ellen G. White books, hymn audio, and sheet music are fetched from public sources (including the AdventCompass-Assets GitHub repository) when you download them or when a translation is queued for offline use. Those requests do not include your notes, habits, or other personal content — only what is needed to fetch the file.',
    ],
  },
  {
    heading: 'Sharing, Widgets, and Notifications',
    paragraphs: [
      'If you share a verse, hymn, or Bible Scroll card, the operating system’s share sheet opens. Whatever you send goes to the app you pick, not to us.',
      'Home-screen widgets read the same local logs already on your device. They do not send that data off the device.',
      'Reminder notifications are scheduled and delivered on your device. They are not push notifications from a remote server.',
    ],
  },
  {
    heading: 'Children’s Privacy',
    paragraphs: [
      'AdventCompass does not require an account and does not collect personal information from children for our own records. Optional online AI should not be used to send a child’s personal information to Groq.',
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
