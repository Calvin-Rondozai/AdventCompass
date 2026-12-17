import React from 'react';

import { TERMS_URL } from '@/constants/legal';
import { HostedLegalPage } from '@/components/legal/HostedLegalPage';

export default function TermsOfUseScreen() {
  return <HostedLegalPage url={TERMS_URL} />;
}
