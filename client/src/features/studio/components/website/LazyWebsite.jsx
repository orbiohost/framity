'use client';

/* The Website panel, loaded the first time it opens. */
import dynamic from 'next/dynamic';

export const WebsitePanel = dynamic(() => import('./WebsitePanel').then((m) => m.WebsitePanel), { ssr: false, loading: () => null });
