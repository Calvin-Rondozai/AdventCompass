import React from 'react';

import { TERMS_URL } from '@/constants/legal';
import { HostedLegalPage, LegalSection } from '@/components/legal/HostedLegalPage';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Acceptance of Terms',
    paragraphs: [
      'By installing or using AdventCompass, you agree to these Terms of Use. If you do not agree, please do not use the app.',
    ],
  },
  {
    heading: 'Use of the App',
    paragraphs: [
      'AdventCompass is provided for personal, non-commercial use as a Bible study, devotional, and hymnal companion. You may use it on your own devices for your own spiritual study and reference.',
    ],
  },
  {
    heading: 'Content Included in the App',
    paragraphs: [
      'Bible translations, Ellen G. White writings, hymnals, commentary, and other reference material bundled with the app are included under their respective public-domain status or permitted-use terms. Ownership of that content remains with its original authors or publishers; AdventCompass does not claim authorship of it.',
    ],
  },
  {
    heading: 'Your Own Content',
    paragraphs: [
      'Notes, journal entries, highlights, and any other content you create in the app remain yours. Since this content is stored only on your device (see the Privacy Policy), you are responsible for backing it up if you want to keep it beyond the life of your device or app installation.',
    ],
  },
  {
    heading: 'Health & Wellness Feature',
    paragraphs: [
      'The water and exercise tracking feature is a simple personal log, not medical advice or a medical device. Consult a qualified professional for guidance on your health.',
    ],
  },
  {
    heading: 'No Warranty',
    paragraphs: [
      'AdventCompass is provided “as is,” without warranty of any kind. While care is taken to keep Bible text, hymnal content, and reference material accurate, we do not guarantee the app will be error-free, uninterrupted, or fit for any particular purpose.',
    ],
  },
  {
    heading: 'Limitation of Liability',
    paragraphs: [
      'To the fullest extent permitted by law, the developer is not liable for any indirect, incidental, or consequential damages arising from your use of, or inability to use, the app.',
    ],
  },
  {
    heading: 'Changes',
    paragraphs: [
      'The app and these terms may be updated from time to time. Continued use of the app after an update means you accept the revised terms.',
    ],
  },
  {
    heading: 'Contact Us',
    paragraphs: ['Questions about these terms can be sent to the email below.'],
  },
];

export default function TermsOfUseScreen() {
  return <HostedLegalPage url={TERMS_URL} sections={SECTIONS} />;
}
