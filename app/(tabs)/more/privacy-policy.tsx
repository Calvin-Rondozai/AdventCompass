import React from 'react';

import { PRIVACY_URL } from '@/constants/legal';
import { HostedLegalPage } from '@/components/legal/HostedLegalPage';

export default function PrivacyPolicyScreen() {
  return <HostedLegalPage url={PRIVACY_URL} />;
}
