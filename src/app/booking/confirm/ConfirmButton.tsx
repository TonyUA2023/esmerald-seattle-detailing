'use client';

import { useState } from 'react';
import Link from 'next/link';
import styles from './confirm.module.css';

type Result = 'confirmed' | 'already_confirmed' | 'expired' | 'cancelled' | 'slot_taken' | 'invalid' | 'error';

const MESSAGES: Record<Result, { text: string; tone: 'success' | 'warning' | 'error' }> = {
  confirmed: { text: 'Your appointment is confirmed! A confirmation email is on its way.', tone: 'success' },
  already_confirmed: { text: 'This appointment was already confirmed. See you soon!', tone: 'success' },
  expired: { text: 'This confirmation link expired. Please book again or chat with us.', tone: 'warning' },
  slot_taken: { text: 'Sorry — this time slot was taken while the link was pending. Please book a new time or chat with us.', tone: 'warning' },
  cancelled: { text: 'This appointment was cancelled. Please book a new appointment.', tone: 'warning' },
  invalid: { text: 'This confirmation link is invalid.', tone: 'error' },
  error: { text: 'Something went wrong. Please try again in a moment.', tone: 'error' },
};

export default function ConfirmButton({ token, calendarUrl }: { token: string; calendarUrl: string }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function confirm() {
    setLoading(true);
    try {
      const res = await fetch('/api/booking/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as { status?: Result };
      setResult(data.status && data.status in MESSAGES ? data.status : 'error');
    } catch {
      setResult('error');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    const msg = MESSAGES[result];
    const ok = result === 'confirmed' || result === 'already_confirmed';
    return (
      <>
        <div className={`${styles.status} ${styles[msg.tone]}`} role="status">{msg.text}</div>
        {ok ? (
          <a className={styles.btn} href={calendarUrl} target="_blank" rel="noopener noreferrer">Add to my Google Calendar</a>
        ) : (
          <Link className={styles.btn} href="/book">Book a new appointment</Link>
        )}
        <Link className={styles.btnSecondary} href="/">Back to home</Link>
      </>
    );
  }

  return (
    <button type="button" className={styles.btn} onClick={confirm} disabled={loading}>
      {loading ? 'Confirming…' : 'Confirm my appointment'}
    </button>
  );
}
